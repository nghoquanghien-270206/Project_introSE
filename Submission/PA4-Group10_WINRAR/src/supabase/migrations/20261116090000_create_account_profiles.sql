create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  contact_phone text not null default '' check (char_length(contact_phone) <= 32),
  avatar_url text not null default '' check (char_length(avatar_url) <= 2048),
  is_parent boolean not null default true check (is_parent),
  is_tutor boolean not null default false,
  is_admin boolean not null default false,
  active_role text not null default 'learner',
  constraint profiles_authorized_role check (
    active_role = 'learner' or (active_role = 'tutor' and is_tutor)
  )
);

alter table public.profiles enable row level security;

revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, contact_phone, avatar_url, active_role)
  on public.profiles to authenticated;
grant select, update on public.profiles to service_role;

create policy profiles_read_self on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy profiles_update_self on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function public.provision_account_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.provision_account_profile() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.provision_account_profile();

insert into public.profiles (id) select id from auth.users
on conflict (id) do nothing;

-- The owner-backed view intentionally exposes only verified tutor display names.
create view public.public_tutor_identities
with (security_invoker = false, security_barrier = true)
as select id, display_name from public.profiles where is_tutor;

revoke all on public.public_tutor_identities from public, anon, authenticated;
grant select on public.public_tutor_identities to anon, authenticated;
