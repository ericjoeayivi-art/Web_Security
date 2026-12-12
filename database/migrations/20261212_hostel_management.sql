create table if not exists public.hostel_rooms (
  room_id uuid primary key default gen_random_uuid(),
  block_name text not null,
  room_number text not null,
  room_type text not null check (room_type in ('single', 'double', 'triple', 'dormitory')),
  capacity integer not null check (capacity between 1 and 20),
  monthly_rate numeric(12,2) not null check (monthly_rate >= 0),
  status text not null default 'available'
    check (status in ('available', 'occupied', 'maintenance', 'reserved')),
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_name, room_number)
);

create table if not exists public.hostel_residents (
  resident_id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  student_id text unique,
  guardian_name text,
  guardian_phone text,
  emergency_contact text,
  emergency_phone text,
  gender text check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  status text not null default 'active'
    check (status in ('active', 'checked_out', 'pending', 'suspended')),
  check_in_date date,
  check_out_date date,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hostel_allocations (
  allocation_id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.hostel_residents(resident_id) on delete cascade,
  room_id uuid not null references public.hostel_rooms(room_id) on delete restrict,
  bed_label text,
  allocated_from date not null,
  allocated_until date,
  allocation_status text not null default 'active'
    check (allocation_status in ('active', 'ended', 'cancelled')),
  monthly_rate numeric(12,2) check (monthly_rate >= 0),
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hostel_payments (
  payment_id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.hostel_residents(resident_id) on delete cascade,
  allocation_id uuid references public.hostel_allocations(allocation_id) on delete set null,
  amount numeric(12,2) not null check (amount >= 0),
  payment_method text not null check (payment_method in ('cash', 'bank_transfer', 'card', 'mobile_money')),
  payment_period text,
  payment_status text not null default 'paid'
    check (payment_status in ('pending', 'paid', 'partially_paid', 'refunded', 'failed')),
  reference text,
  paid_at timestamptz,
  recorded_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hostel_maintenance (
  maintenance_id uuid primary key default gen_random_uuid(),
  room_id uuid references public.hostel_rooms(room_id) on delete set null,
  title text not null,
  description text,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'open'
    check (status in ('open', 'assigned', 'in_progress', 'resolved', 'closed')),
  reported_by uuid,
  assigned_to uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hostel_housekeeping (
  housekeeping_id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.hostel_rooms(room_id) on delete cascade,
  cleaning_date date not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'failed')),
  inspector_notes text,
  assigned_to uuid,
  completed_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_hostel_rooms_status on public.hostel_rooms(status);
create index if not exists idx_hostel_residents_status on public.hostel_residents(status);
create index if not exists idx_hostel_residents_student on public.hostel_residents(student_id);
create index if not exists idx_hostel_allocations_resident on public.hostel_allocations(resident_id);
create index if not exists idx_hostel_allocations_room on public.hostel_allocations(room_id);
create index if not exists idx_hostel_allocations_status on public.hostel_allocations(allocation_status);
create index if not exists idx_hostel_payments_resident on public.hostel_payments(resident_id);
create index if not exists idx_hostel_payments_status on public.hostel_payments(payment_status);
create index if not exists idx_hostel_maintenance_status on public.hostel_maintenance(status);
create index if not exists idx_hostel_housekeeping_room on public.hostel_housekeeping(room_id);

alter table public.hostel_rooms enable row level security;
alter table public.hostel_residents enable row level security;
alter table public.hostel_allocations enable row level security;
alter table public.hostel_payments enable row level security;
alter table public.hostel_maintenance enable row level security;
alter table public.hostel_housekeeping enable row level security;

drop policy if exists hostel_rooms_authenticated_read on public.hostel_rooms;
create policy hostel_rooms_authenticated_read
on public.hostel_rooms for select to authenticated
using (public.has_permission('hostel.rooms.read'));

drop policy if exists hostel_rooms_authorised_write on public.hostel_rooms;
create policy hostel_rooms_authorised_write
on public.hostel_rooms for all to authenticated
using (public.has_permission('hostel.rooms.manage'))
with check (public.has_permission('hostel.rooms.manage'));

drop policy if exists hostel_residents_authorised_read on public.hostel_residents;
create policy hostel_residents_authorised_read
on public.hostel_residents for select to authenticated
using (public.has_permission('hostel.residents.read'));

drop policy if exists hostel_residents_authorised_write on public.hostel_residents;
create policy hostel_residents_authorised_write
on public.hostel_residents for all to authenticated
using (public.has_permission('hostel.residents.manage'))
with check (public.has_permission('hostel.residents.manage'));

drop policy if exists hostel_allocations_authorised_read on public.hostel_allocations;
create policy hostel_allocations_authorised_read
on public.hostel_allocations for select to authenticated
using (public.has_permission('hostel.allocations.read'));

drop policy if exists hostel_allocations_authorised_write on public.hostel_allocations;
create policy hostel_allocations_authorised_write
on public.hostel_allocations for all to authenticated
using (public.has_permission('hostel.allocations.manage'))
with check (public.has_permission('hostel.allocations.manage'));

drop policy if exists hostel_payments_authorised_read on public.hostel_payments;
create policy hostel_payments_authorised_read
on public.hostel_payments for select to authenticated
using (public.has_permission('hostel.payments.read'));

drop policy if exists hostel_payments_authorised_write on public.hostel_payments;
create policy hostel_payments_authorised_write
on public.hostel_payments for all to authenticated
using (public.has_permission('hostel.payments.manage'))
with check (public.has_permission('hostel.payments.manage'));

drop policy if exists hostel_maintenance_authorised_read on public.hostel_maintenance;
create policy hostel_maintenance_authorised_read
on public.hostel_maintenance for select to authenticated
using (public.has_permission('hostel.maintenance.read'));

drop policy if exists hostel_maintenance_authorised_write on public.hostel_maintenance;
create policy hostel_maintenance_authorised_write
on public.hostel_maintenance for all to authenticated
using (public.has_permission('hostel.maintenance.manage'))
with check (public.has_permission('hostel.maintenance.manage'));

drop policy if exists hostel_housekeeping_authorised_read on public.hostel_housekeeping;
create policy hostel_housekeeping_authorised_read
on public.hostel_housekeeping for select to authenticated
using (public.has_permission('hostel.housekeeping.read'));

drop policy if exists hostel_housekeeping_authorised_write on public.hostel_housekeeping;
create policy hostel_housekeeping_authorised_write
on public.hostel_housekeeping for all to authenticated
using (public.has_permission('hostel.housekeeping.manage'))
with check (public.has_permission('hostel.housekeeping.manage'));

insert into public.permissions (permission_key, description, resource, action)
values
  ('hostel.rooms.read', 'View hostel rooms', 'hostel_rooms', 'read'),
  ('hostel.rooms.manage', 'Manage hostel rooms', 'hostel_rooms', 'manage'),
  ('hostel.residents.read', 'View hostel residents', 'hostel_residents', 'read'),
  ('hostel.residents.manage', 'Manage hostel residents', 'hostel_residents', 'manage'),
  ('hostel.allocations.read', 'View room allocations', 'hostel_allocations', 'read'),
  ('hostel.allocations.manage', 'Manage room allocations', 'hostel_allocations', 'manage'),
  ('hostel.payments.read', 'View resident payments', 'hostel_payments', 'read'),
  ('hostel.payments.manage', 'Manage resident payments', 'hostel_payments', 'manage'),
  ('hostel.maintenance.read', 'View maintenance requests', 'hostel_maintenance', 'read'),
  ('hostel.maintenance.manage', 'Manage maintenance requests', 'hostel_maintenance', 'manage'),
  ('hostel.housekeeping.read', 'View housekeeping tasks', 'hostel_housekeeping', 'read'),
  ('hostel.housekeeping.manage', 'Manage housekeeping tasks', 'hostel_housekeeping', 'manage')
on conflict (permission_key) do update set description = excluded.description;

insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
join public.permissions p on p.permission_key in (
  'hostel.rooms.read', 'hostel.residents.read', 'hostel.allocations.read',
  'hostel.payments.read', 'hostel.maintenance.read', 'hostel.housekeeping.read'
)
where r.role_name in ('Inputer', 'Manager', 'Admin', 'Administrator')
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
join public.permissions p on p.permission_key like 'hostel.%'
where r.role_name in ('Manager', 'Admin', 'Administrator')
on conflict do nothing;
