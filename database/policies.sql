alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_logs enable row level security;
alter table public.security_events enable row level security;
alter table public.backup_records enable row level security;
alter table public.backup_settings enable row level security;
alter table public.system_settings enable row level security;

create policy "Users can view their own profile"
on public.profiles for select
using (id = auth.uid() or public.has_permission('users.read'));

create policy "Users can update their own profile"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

create policy "Admins can read roles"
on public.roles for select
using (public.has_permission('roles.read'));

create policy "Admins can read permissions"
ON public.permissions FOR SELECT
USING (public.has_permission('permissions.manage') or public.has_permission('roles.read'));

create policy "Admins can read role permissions"
ON public.role_permissions FOR SELECT
USING (public.has_permission('roles.read') or public.has_permission('permissions.manage'));

create policy "Users can read their role assignments"
on public.user_roles for select
using (user_id = auth.uid() or public.has_permission('roles.assign') or public.has_permission('users.read'));

create policy "Auditors and authorised staff can read audit logs"
on public.audit_logs for select
using (public.has_permission('audit.read'));

create policy "Auditors and authorised staff can read security events"
on public.security_events for select
using (public.has_permission('security.read'));

create policy "Authorised staff can read backup records"
on public.backup_records for select
using (public.has_permission('backup.read'));

create policy "Authorised administrators can read backup settings"
on public.backup_settings for select
using (public.has_permission('backup.read') or public.has_permission('settings.read'));

create policy "Authorised administrators can read system settings"
on public.system_settings for select
using (public.has_permission('settings.read'));

revoke all on public.audit_logs from anon;
revoke insert, update, delete on public.audit_logs from authenticated;
revoke all on public.security_events from anon;
revoke update, delete on public.security_events from authenticated;

-- Trusted backend service access
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

alter default privileges in schema public
grant select, insert, update, delete on tables to service_role;

-- Public and browser clients receive no implicit table access. RLS remains mandatory.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
