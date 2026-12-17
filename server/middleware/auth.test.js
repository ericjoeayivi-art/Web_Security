import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jwtVerify } from 'jose';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticationMiddleware } from './auth.js';

vi.mock('jose', () => ({
  createRemoteJWKSet: vi.fn(() => ({})),
  jwtVerify: vi.fn()
}));

vi.mock('../config/supabase.js', () => ({
  supabaseAdmin: { from: vi.fn() }
}));

describe('authenticationMiddleware', () => {
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
    vi.clearAllMocks();
  });

  it('continues for a valid MFA-verified Supabase session', async () => {
    const profile = {
      id: 'user-id',
      email: 'user@example.com',
      full_name: 'Test User',
      account_status: 'active',
      mfa_verified_at: null,
      mfa_method: 'totp'
    };
    const profileQuery = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn().mockResolvedValue({ data: profile, error: null })
    };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);

    const rolesQuery = {
      select: vi.fn(),
      eq: vi.fn().mockResolvedValue({ data: [], error: null })
    };
    rolesQuery.select.mockReturnValue(rolesQuery);
    vi.mocked(supabaseAdmin.from).mockImplementation((table) => (
      table === 'profiles' ? profileQuery : rolesQuery
    ));
    vi.mocked(jwtVerify).mockResolvedValue({
      payload: { sub: 'user-id', aal: 'aal2' }
    });

    const req = {
      headers: { authorization: 'Bearer valid-token' },
      path: '/session'
    };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await authenticationMiddleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(req.user).toMatchObject({ id: 'user-id', mfaEnabled: true, mfaVerified: true });
    expect(req.auth.isMfaVerified).toBe(true);
    expect(res.status).not.toHaveBeenCalled();
  });
});
