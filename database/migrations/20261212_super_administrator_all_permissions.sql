insert into public.role_permissions (role_id, permission_id)
select r.role_id, p.permission_id
from public.roles r
cross join public.permissions p
where r.role_name = 'Super Administrator'
on conflict do nothing;

select r.role_name, count(rp.permission_id) as assigned_permissions
from public.roles r
left join public.role_permissions rp on rp.role_id = r.role_id
where r.role_name = 'Super Administrator'
group by r.role_name;
