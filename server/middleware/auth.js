import { createRemoteJWKSet, jwtVerify } from 'jose';
import { supabaseAdmin } from '../config/supabase.js';

let jwks;

export function requireTrustedOrigin(req, res, next) {
  const origin = req.get('origin');
  const configuredOrigin = process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173';
  if (!origin || origin === configuredOrigin) return next();
  return res.status(403).json({ error: 'Request origin is not allowed' });
}

export function challengeAuthentication(_purpose) {
  return (req, res, next) => {
    return res.status(501).json({ error: 'Use the Supabase MFA challenge flow instead' });
  };
}

export async function authenticationMiddleware(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authorization.slice(7);
  if (!process.env.SUPABASE_URL || !supabaseAdmin) {
    return res.status(500).json({ error: 'Supabase authentication is not configured' });
  }

  jwks ??= createRemoteJWKSet(
    new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
  );

  try {
    const { payload } = await jwtVerify(token, jwks, {
      audience: 'authenticated',
      issuer: `${process.env.SUPABASE_URL}/auth/v1`
    });

    const userId = payload.sub;
    const assuranceLevel = payload.aal || 'aal1';
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, account_status, mfa_verified_at, mfa_method')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) return res.status(403).json({ error: 'User profile not found' });
    if (profile.account_status === 'suspended') return res.status(403).json({ error: 'This account has been suspended' });

    const { data: assignments, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role_id, roles(role_name)')
      .eq('user_id', userId);

    if (roleError) throw roleError;

    const roles = [];
    const permissions = [];
    for (const assignment of assignments || []) {
      const roleName = assignment.roles?.role_name;
      if (roleName && !roles.includes(roleName)) roles.push(roleName);

      const { data: rolePermissions } = await supabaseAdmin
        .from('role_permissions')
        .select('permissions(permission_key)')
        .eq('role_id', assignment.role_id);

      for (const item of rolePermissions || []) {
        const permission = item.permissions?.permission_key;
        if (permission && !permissions.includes(permission)) permissions.push(permission);
      }
    }

    req.user = {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      mfaEnabled: assuranceLevel === 'aal2' || (profile.mfa_method === 'email' && hasRecentMfa),
      mfaVerified: assuranceLevel === 'aal2' || (profile.mfa_method === 'email' && hasRecentMfa),
      roles
    };
    const verificationAge = profile.mfa_verified_at
      ? Date.now() - new Date(profile.mfa_verified_at).getTime()
      : Number.POSITIVE_INFINITY;
    const hasRecentMfa = verificationAge >= 0 && verificationAge <= 15 * 60 * 1000;
    const isMfaVerified = assuranceLevel === 'aal2' || (profile.mfa_method === 'email' && hasRecentMfa);

    req.auth = { userId, roles, permissions, assuranceLevel, isMfaVerified };

    if (!isMfaVerified && req.path !== '/session' && req.path !== '/mfa/complete') {
      return res.status(401).json({
        error: 'Two-factor authentication is required',
        required_assurance: 'mfa'
      });
    }

    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired Supabase session' });
  }
}
