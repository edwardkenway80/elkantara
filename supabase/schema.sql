-- El Kantara: field installation tracking
-- IMPORTANT: building_key is a generated feature identity. Original source attributes
-- (ID_Batie, ID_Quartie, ID_Rue) are retained separately and never rewritten.
-- Feature keys depend on the stable order of features in layers/Batie_1.js.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'contractor' check (role in ('admin','contractor')),
  created_at timestamptz not null default now()
);

create table if not exists public.building_installations (
  building_key text primary key,
  id_batie text,
  id_quartie text,
  id_rue text,
  installed boolean not null default false,
  installed_at timestamptz,
  installed_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.installation_audit (
  id bigint generated always as identity primary key,
  building_key text not null,
  id_batie text,
  id_quartie text,
  id_rue text,
  old_installed boolean,
  new_installed boolean not null,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.building_installations enable row level security;
alter table public.installation_audit enable row level security;

create or replace function public.current_app_role()
returns text
language sql stable security definer
set search_path = public
as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin"
on public.profiles for select to authenticated
using (id = auth.uid() or public.current_app_role() = 'admin');

drop policy if exists "public read installations" on public.building_installations;
create policy "public read installations"
on public.building_installations for select to anon, authenticated
using (true);

drop policy if exists "contractor and admin insert installations" on public.building_installations;
create policy "contractor and admin insert installations"
on public.building_installations for insert to authenticated
with check (
  public.current_app_role() in ('contractor','admin')
  and installed_by = auth.uid()
);

drop policy if exists "contractor and admin update installations" on public.building_installations;
create policy "contractor and admin update installations"
on public.building_installations for update to authenticated
using (public.current_app_role() in ('contractor','admin'))
with check (
  public.current_app_role() in ('contractor','admin')
  and installed_by = auth.uid()
);

drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles"
on public.profiles for all to authenticated
using (public.current_app_role() = 'admin')
with check (public.current_app_role() = 'admin');

drop policy if exists "admin reads audit" on public.installation_audit;
create policy "admin reads audit"
on public.installation_audit for select to authenticated
using (public.current_app_role() = 'admin');

-- Prevent changing the source identity/attributes after the first insert.
create or replace function public.protect_building_identity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.building_key is distinct from old.building_key
     or new.id_batie is distinct from old.id_batie
     or new.id_quartie is distinct from old.id_quartie
     or new.id_rue is distinct from old.id_rue then
    raise exception 'Building source identity fields are immutable';
  end if;
  new.updated_at = now();
  return new;
end
$$;

drop trigger if exists protect_building_identity_trigger on public.building_installations;
create trigger protect_building_identity_trigger
before update on public.building_installations
for each row execute function public.protect_building_identity();

create or replace function public.log_installation_change()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.installation_audit
      (building_key,id_batie,id_quartie,id_rue,old_installed,new_installed,changed_by)
    values
      (new.building_key,new.id_batie,new.id_quartie,new.id_rue,null,new.installed,auth.uid());
  elsif old.installed is distinct from new.installed then
    insert into public.installation_audit
      (building_key,id_batie,id_quartie,id_rue,old_installed,new_installed,changed_by)
    values
      (new.building_key,new.id_batie,new.id_quartie,new.id_rue,old.installed,new.installed,auth.uid());
  end if;
  return new;
end
$$;

drop trigger if exists installation_audit_trigger on public.building_installations;
create trigger installation_audit_trigger
after insert or update on public.building_installations
for each row execute function public.log_installation_change();

grant select on public.building_installations to anon, authenticated;
grant insert, update on public.building_installations to authenticated;
grant select on public.profiles to authenticated;
grant insert, update, delete on public.profiles to authenticated;
grant select on public.installation_audit to authenticated;
grant usage, select on sequence public.installation_audit_id_seq to authenticated;

-- Create the first user in Authentication, then add its profile as admin:
-- insert into public.profiles(id,display_name,role)
-- values ('AUTH_USER_UUID','مدير النظام','admin');
-- For each contractor, create an Auth user then add:
-- insert into public.profiles(id,display_name,role)
-- values ('CONTRACTOR_AUTH_UUID','اسم المقاول','contractor');
