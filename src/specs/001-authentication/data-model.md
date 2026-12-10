# Data Model: Authentication & Account Profiles (QH-03)

**Feature**: `001-authentication` | **Scope**: QH-03 Data Foundation  
**Author**: Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển  
**Reference**: `src/supabase/migrations/20261116090000_create_account_profiles.sql`

---

## 1. Relational Schema Architecture

```
+-------------------------------------------------------------+
|                         auth.users                          |
|             (Managed by Supabase Auth / GoTrue)             |
+-------------------------------------------------------------+
| id                  UUID PK                                 |
| email               VARCHAR UNIQUE                          |
| encrypted_password  VARCHAR                                 |
| email_confirmed_at  TIMESTAMPTZ NULLABLE                    |
| raw_user_meta_data  JSONB                                   |
| created_at          TIMESTAMPTZ                             |
+-------------------------------------------------------------+
                              |
                              | 1 : 1 (ON DELETE CASCADE)
                              | Trigger: on_auth_user_created
                              v
+-------------------------------------------------------------+
|                       public.profiles                       |
|           (Application Identity & Account Profile)          |
+-------------------------------------------------------------+
| id                  UUID PK -> references auth.users(id)    |
| display_name        TEXT NOT NULL DEFAULT '' (<= 100 chars) |
| contact_phone       TEXT NOT NULL DEFAULT '' (<= 32 chars)  |
| avatar_url          TEXT NOT NULL DEFAULT '' (<= 2048 chars)|
| is_parent           BOOLEAN NOT NULL DEFAULT true CHECK(t)  |
| is_tutor            BOOLEAN NOT NULL DEFAULT false          |
| is_admin            BOOLEAN NOT NULL DEFAULT false          |
| active_role         TEXT NOT NULL DEFAULT 'learner'         |
+-------------------------------------------------------------+
| Constraint: profiles_authorized_role                        |
|   CHECK (active_role = 'learner' OR                         |
|         (active_role = 'tutor' AND is_tutor))               |
+-------------------------------------------------------------+
                              |
                              | Exposes narrow projection where is_tutor = true
                              v
+-------------------------------------------------------------+
|               public.public_tutor_identities                |
|                    (Security Barrier View)                  |
+-------------------------------------------------------------+
| id                  UUID                                    |
| display_name        TEXT                                    |
| avatar_url          TEXT (added in 20261123180000)          |
+-------------------------------------------------------------+
```

---

## 2. Table Specifications

### Table: `public.profiles`

| Column | Type | Constraints | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `REFERENCES auth.users(id) ON DELETE CASCADE` | N/A | Unique account profile identifier linked directly to Supabase Auth user. |
| `display_name` | `TEXT` | `NOT NULL`, `CHECK (char_length(display_name) <= 100)` | `''` | User's preferred public display name. |
| `contact_phone` | `TEXT` | `NOT NULL`, `CHECK (char_length(contact_phone) <= 32)` | `''` | Personal contact phone number. Private; withheld from public marketplace. |
| `avatar_url` | `TEXT` | `NOT NULL`, `CHECK (char_length(avatar_url) <= 2048)` | `''` | URI reference to profile picture stored in object storage. |
| `is_parent` | `BOOLEAN` | `NOT NULL`, `CHECK (is_parent)` | `true` | Baseline learner access capability. Invariant: always `true`. |
| `is_tutor` | `BOOLEAN` | `NOT NULL` | `false` | Tutor verification credential. Mutation restricted strictly to trusted admin operations. |
| `is_admin` | `BOOLEAN` | `NOT NULL` | `false` | System administrator privilege. Mutation restricted strictly to trusted operations. |
| `active_role` | `TEXT` | `NOT NULL`, `CHECK (active_role IN ('learner', 'tutor'))` | `'learner'` | Current active workspace mode. Must satisfy `profiles_authorized_role`. |

#### Table Constraints:
- `profiles_authorized_role`:
  ```sql
  CONSTRAINT profiles_authorized_role CHECK (
    active_role = 'learner' or (active_role = 'tutor' and is_tutor)
  )
  ```
  Guarantees that an account without tutor verification (`is_tutor = false`) can never possess `active_role = 'tutor'`.

---

## 3. Security Grants & Row-Level Security (RLS)

### 3.1. Table Grants & Column Restrictions
```sql
-- 1. Revoke default public access
REVOKE ALL ON public.profiles FROM public, anon, authenticated;

-- 2. Read permissions for authenticated accounts
GRANT SELECT ON public.profiles TO authenticated;

-- 3. Column-restricted update permissions:
-- Authenticated users CAN ONLY update personal details and authorized active_role.
-- They CANNOT update id, is_parent, is_tutor, or is_admin.
GRANT UPDATE (display_name, contact_phone, avatar_url, active_role)
  ON public.profiles TO authenticated;

-- 4. Service role retains administrative management
GRANT SELECT, UPDATE ON public.profiles TO service_role;
```

### 3.2. Row-Level Security Policies
```sql
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Owner read policy: User can only select their own profile row
CREATE POLICY profiles_read_self ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

-- Owner update policy: User can only update their own profile row
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);
```

---

## 4. Automatic Provisioning Trigger & Backfill

### 4.1. Trigger Function
```sql
CREATE FUNCTION public.provision_account_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (new.id)
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_account_profile() FROM public, anon, authenticated;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.provision_account_profile();
```

### 4.2. Existing Account Backfill (Idempotent)
```sql
-- Idempotently provision profiles for any accounts created prior to migration execution
INSERT INTO public.profiles (id)
SELECT id FROM auth.users
ON CONFLICT (id) DO NOTHING;
```

---

## 5. Public Tutor Projection View

```sql
CREATE VIEW public.public_tutor_identities
WITH (security_invoker = false, security_barrier = true)
AS
  SELECT id, display_name
  FROM public.profiles
  WHERE is_tutor;

REVOKE ALL ON public.public_tutor_identities FROM public, anon, authenticated;
GRANT SELECT ON public.public_tutor_identities TO anon, authenticated;
```
- **Privacy Enforcement**: Contact phone numbers and email addresses are omitted completely from this projection. Migration `20261123180000_fix_account_profiles_and_storage.sql` extends this view to include `avatar_url` alongside `id` and `display_name`.
- **Filtering**: Only profiles with `is_tutor = true` appear in the view.

---

## 6. Role Lifecycle & State Machine Transitions

```
                    [ Visitor Submits Registration ]
                                  |
                                  v
                    [ auth.users row created ]
                                  |
                                  | (Trigger: on_auth_user_created)
                                  v
              [ public.profiles created (Default: Learner) ]
                     is_parent: true
                     is_tutor: false
                     is_admin: false
                     active_role: 'learner'
                                  |
               +------------------+------------------+
               | Email not verified                  | Email OTP verified / Google sign-in
               v                                     v
      [ Access Blocked: 401 ]               [ Active Learner Session ]
                                                     |
                                                     | Admin reviews qualifications & approves
                                                     v
                                            [ is_tutor := true ]
                                                     |
                               +---------------------+---------------------+
                               | User switches mode                        | User switches mode
                               v                                           v
                     ( active_role := 'tutor' )                  ( active_role := 'learner' )
                     [ Tutor Workspace Active ]                  [ Learner Workspace Active ]
                               |                                           ^
                               | Admin revokes tutor status                |
                               +-------------------------------------------+
                                 is_tutor := false, active_role := 'learner'
```

---

## 7. Downstream Module Integration Contract

All subsequent functional modules integrate with the Authentication & Identity foundation by referencing `public.profiles(id)`:

| Module | Schema Reference | Purpose | Governance Rule |
| :--- | :--- | :--- | :--- |
| **Tutor Profile (Trọng Nhân)** | `tutor_profiles.account_id REFERENCES public.profiles(id)` | Links verified tutor profile, academic/professional credentials, schedule, and AI CV generations to the account | Must verify `is_tutor = true` before creating or publishing a verified public tutor listing (no tutor-set hourly rates per PA4 Vision) |
| **Tuition Requests (Anh Võ)** | `tuition_requests.user_id REFERENCES public.profiles(id)` | Tracks learner ownership of class listings | Created strictly under `active_role = 'learner'` context |
| **Class Managing, Payments & 30-Day Insurance (Thúy Hiền)** | `class_engagements.learner_id`, `class_engagements.tutor_id REFERENCES public.profiles(id)` | Enforces dual-party participant identities across payment plans, schedules, and 30-day insurance claims | Verified against `CurrentAccount.id` and participant ownership rules |
| **Shared Dual-Channel Notifications (Wave 006)** | `user_notifications.recipient_id REFERENCES public.profiles(id)` | In-app Header Notification Bell alerts (`Migration #18`) paired with `email_notifications` deduplication | Documented in full in [006/data-model.md](../006-pa5-integration-stabilization/data-model.md) (no standalone `001` feature change) |
