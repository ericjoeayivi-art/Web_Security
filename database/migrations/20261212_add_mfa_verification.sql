alter table public.profiles
  add column if not exists mfa_verified_at timestamptz,
  add column if not exists mfa_method text
    check (mfa_method in ('totp', 'email'));

create index if not exists idx_profiles_mfa_verified_at
  on public.profiles(mfa_verified_at desc);
