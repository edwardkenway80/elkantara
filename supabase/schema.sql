-- El Kantara: central installation tracking
-- Run in Supabase SQL Editor. Public map read; authenticated contractor/admin writes.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null check (role in ('admin','contractor')) default 'contractor',
  created_at timestamptz not null default now()
);
create table if not exists public.building_installations (
  building_id text primary key,
  installed boolean not null default false,
  installed_at timestamptz,
  installed_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create table if not exists public.installation_audit (
  id bigint generated always as identity primary key,
  building_id text not null,
  old_installed boolean,
  new_installed boolean not null,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.building_installations enable row level security;
alter table public.installation_audit enable row level security;
create or replace function public.current_app_role()
returns text language sql stable security definer set search_path=public
as $$ select role from public.profiles where id=auth.uid() $$;
drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select using (id=auth.uid() or public.current_app_role()='admin');
drop policy if exists "public read installations" on public.building_installations;
create policy "public read installations" on public.building_installations for select using (true);
drop policy if exists "contractor and admin update installations" on public.building_installations;
create policy "contractor and admin update installations" on public.building_installations for insert to authenticated with check (public.current_app_role() in ('contractor','admin') and installed_by=auth.uid());
drop policy if exists "contractor and admin modify installations" on public.building_installations;
create policy "contractor and admin modify installations" on public.building_installations for update to authenticated using (public.current_app_role() in ('contractor','admin')) with check (public.current_app_role() in ('contractor','admin') and installed_by=auth.uid());
drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles for all to authenticated using (public.current_app_role()='admin') with check (public.current_app_role()='admin');
create or replace function public.log_installation_change()
returns trigger language plpgsql security definer set search_path=public
as $$ begin
 insert into public.installation_audit(building_id,old_installed,new_installed,changed_by)
 values(new.building_id,case when tg_op='INSERT' then null else old.installed end,new.installed,auth.uid());
 new.updated_at=now(); return new;
end $$;
drop trigger if exists installation_audit_trigger on public.building_installations;
create trigger installation_audit_trigger before insert or update on public.building_installations
for each row execute function public.log_installation_change();
drop policy if exists "admin reads audit" on public.installation_audit;
create policy "admin reads audit" on public.installation_audit for select to authenticated using (public.current_app_role()='admin');
grant select on public.building_installations to anon, authenticated;
grant insert,update on public.building_installations to authenticated;
grant select on public.profiles to authenticated;
grant select on public.installation_audit to authenticated;
-- Create the first auth user in Supabase Dashboard, then promote it:
-- update public.profiles set role='admin' where id='AUTH_USER_UUID';
-- Add a profile for each contractor after creating their Auth user:
-- insert into public.profiles(id,display_name,role) values ('AUTH_USER_UUID','اسم المقاول','contractor');
