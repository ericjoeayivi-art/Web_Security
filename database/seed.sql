insert into public.roles (role_name, description, is_system_role)
values
  ('Super Administrator', 'Full administrative and system access', true),
  ('Administrator', 'Manage users and authorised operational records', true),
  ('Auditor', 'Read-only audit, security and report access', true),
  ('Standard User', 'Access authorised application features', true),
  ('Guest', 'Restricted access to public information', true)
on conflict (role_name) do nothing;

insert into public.permissions (permission_key, description, resource, action)
values
  ('users.read', 'View users', 'users', 'read'),
  ('users.create', 'Create users', 'users', 'create'),
  ('users.update', 'Update users', 'users', 'update'),
  ('users.suspend', 'Suspend or restore users', 'users', 'suspend'),
  ('roles.read', 'View roles', 'roles', 'read'),
  ('roles.assign', 'Assign roles', 'roles', 'assign'),
  ('permissions.manage', 'Manage permissions', 'permissions', 'manage'),
  ('audit.read', 'View audit logs', 'audit', 'read'),
  ('audit.export', 'Export audit logs', 'audit', 'export'),
  ('security.read', 'View security events', 'security', 'read'),
  ('security.manage', 'Manage security events', 'security', 'manage'),
  ('backup.read', 'View backups', 'backup', 'read'),
  ('backup.create', 'Create backups', 'backup', 'create'),
  ('backup.restore', 'Restore backups', 'backup', 'restore'),
  ('backup.delete', 'Delete backups', 'backup', 'delete'),
  ('settings.read', 'View system settings', 'settings', 'read'),
  ('settings.update', 'Update system settings', 'settings', 'update'),
  ('reports.read', 'View reports', 'reports', 'read'),
  ('database.health.read', 'View database health', 'database', 'read')
ON CONFLICT (permission_key) DO NOTHING;

insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
cross join public.permissions p
where r.role_name = 'Super Administrator'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
join public.permissions p on p.permission_key in (
  'users.read', 'users.create', 'users.update', 'users.suspend',
  'roles.read', 'audit.read', 'security.read', 'security.manage',
  'backup.read', 'backup.create', 'settings.read', 'reports.read',
  'database.health.read'
)
where r.role_name = 'Administrator'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
join public.permissions p on p.permission_key in (
  'audit.read', 'audit.export', 'security.read', 'backup.read', 'reports.read'
)
where r.role_name = 'Auditor'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
join public.permissions p on p.permission_key in ('users.read')
where r.role_name = 'Standard User'
  and p.permission_key = 'users.read'
  and false
on conflict do nothing;
