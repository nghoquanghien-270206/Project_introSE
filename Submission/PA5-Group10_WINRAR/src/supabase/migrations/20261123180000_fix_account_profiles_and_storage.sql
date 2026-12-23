-- 1. Gỡ bỏ check constraint check (is_parent) trên bảng public.profiles để không chặn các vai trò khác
alter table public.profiles drop constraint if exists profiles_is_parent_check;

-- 2. Cập nhật view public.public_tutor_identities bổ sung cột avatar_url để đồng đội làm tính năng Tìm gia sư hiển thị được ảnh đại diện
create or replace view public.public_tutor_identities
with (security_invoker = false, security_barrier = true)
as select id, display_name, avatar_url from public.profiles where is_tutor;

revoke all on public.public_tutor_identities from public, anon, authenticated;
grant select on public.public_tutor_identities to anon, authenticated;

-- 3. Cập nhật trigger function public.provision_account_profile(): Khi user tạo tài khoản hoặc đăng nhập Google OAuth, tự động trích xuất tên và avatar từ raw_user_meta_data vào bảng profiles
create or replace function public.provision_account_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'display_name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url
  where public.profiles.avatar_url = '';
  return new;
end;
$$;

revoke all on function public.provision_account_profile() from public, anon, authenticated;

-- 4. Cấu hình Supabase Storage bucket 'avatars' (public = true) và bổ sung RLS policy cho storage.objects
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "Authenticated users can upload avatars" on storage.objects;
create policy "Authenticated users can upload avatars"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and name like (select auth.uid())::text || '/%'
);

drop policy if exists "Authenticated users can update avatars" on storage.objects;
create policy "Authenticated users can update avatars"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and name like (select auth.uid())::text || '/%'
)
with check (
  bucket_id = 'avatars'
  and name like (select auth.uid())::text || '/%'
);

drop policy if exists "Public can view avatars" on storage.objects;
create policy "Public can view avatars"
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'avatars'
);
