create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.handle_updated_at();

drop trigger if exists set_security_events_updated_at on public.security_events;
create trigger set_security_events_updated_at
before update on public.security_events
for each row execute function public.handle_updated_at();

drop trigger if exists set_backup_records_updated_at on public.backup_records;
create trigger set_backup_records_updated_at
before update on public.backup_records
for each row execute function public.handle_updated_at();

drop trigger if exists set_backup_settings_updated_at on public.backup_settings;
create trigger set_backup_settings_updated_at
before update on public.backup_settings
for each row execute function public.handle_updated_at();

drop trigger if exists set_system_settings_updated_at on public.system_settings;
create trigger set_system_settings_updated_at
before update on public.system_settings
for each row execute function public.handle_updated_at();

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  standard_role_id uuid;
begin
  insert into public.profiles (id, email, full_name, account_status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    'pending_verification'
  )
  on conflict (id) do nothing;

  select role_id into standard_role_id
  from public.roles
  where role_name = 'Standard User';

  if standard_role_id is not null then
    insert into public.user_roles (user_id, role_id)
    values (new.id, standard_role_id)
    on conflict do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_auth_user();

create or replace function public.has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p on p.permission_id = rp.permission_id
    where ur.user_id = auth.uid()
      and p.permission_key = required_permission
  );
$$;
