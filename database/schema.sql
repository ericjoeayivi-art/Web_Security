create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  avatar_url text,
  phone text,
  account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'pending_verification')),
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.roles (
  role_id uuid primary key default gen_random_uuid(),
  role_name text not null unique,
  description text,
  is_system_role boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.permissions (
  permission_id uuid primary key default gen_random_uuid(),
  permission_key text not null unique,
  description text,
  resource text not null,
  action text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  role_id uuid not null references public.roles(role_id) on delete cascade,
  permission_id uuid not null references public.permissions(permission_id) on delete cascade,
  primary key (role_id, permission_id)
);

create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.roles(role_id) on delete restrict,
  assigned_by uuid references auth.users(id),
  assigned_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create table if not exists public.audit_logs (
  audit_id uuid primary key default gen_random_uuid(),
  user_id uuid,
  action text not null,
  event_type text not null,
  table_name text,
  record_id text,
  previous_values jsonb,
  new_values jsonb,
  ip_address inet,
  user_agent text,
  status text not null default 'success'
    check (status in ('success', 'failure', 'warning')),
  timestamp timestamptz not null default now()
);

create table if not exists public.security_events (
  event_id uuid primary key default gen_random_uuid(),
  user_id uuid,
  event_type text not null,
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  description text not null,
  ip_address inet,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.backup_records (
  backup_id uuid primary key default gen_random_uuid(),
  backup_name text not null,
  backup_type text not null check (backup_type in ('manual', 'scheduled')),
  storage_location text not null check (storage_location in ('supabase', 'google_drive', 'local')),
  file_size bigint not null default 0 check (file_size >= 0),
  checksum text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  backup_status text not null check (backup_status in ('pending', 'completed', 'failed')),
  verification_status text not null default 'not_verified'
    check (verification_status in ('not_verified', 'verified', 'failed', 'checksum_mismatch')),
  retention_date timestamptz
);

create table if not exists public.backup_settings (
  setting_id uuid primary key default gen_random_uuid(),
  enabled boolean not null default true,
  schedule text not null default '0 2 * * *',
  retention_days integer not null default 30 check (retention_days > 0),
  local_enabled boolean not null default true,
  google_drive_enabled boolean not null default false,
  supabase_enabled boolean not null default true,
  encryption_required boolean not null default true,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  setting_key text primary key,
  setting_value jsonb not null,
  description text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_status on public.profiles(account_status);
create index if not exists idx_user_roles_user on public.user_roles(user_id);
create index if not exists idx_audit_logs_user on public.audit_logs(user_id);
create index if not exists idx_audit_logs_timestamp on public.audit_logs(timestamp desc);
create index if not exists idx_audit_logs_event_type on public.audit_logs(event_type);
create index if not exists idx_security_events_created on public.security_events(created_at desc);
create index if not exists idx_security_events_updated_at on public.security_events(updated_at);
create index if not exists idx_security_events_severity on public.security_events(severity);
create index if not exists idx_backup_records_created on public.backup_records(created_at desc);
create index if not exists idx_backup_records_updated_at on public.backup_records(updated_at);
create index if not exists idx_backup_records_status on public.backup_records(backup_status);
create index if not exists idx_backup_settings_updated_at on public.backup_settings(updated_at);
create index if not exists idx_system_settings_updated_at on public.system_settings(updated_at);
