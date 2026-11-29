import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks;

export function authenticationMiddleware(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authorization.slice(7);

  if (!process.env.SUPABASE_URL) {
    return res.status(500).json({ error: 'Authentication provider is not configured' });
  }

  jwks ??= createRemoteJWKSet(
    new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
  );

  jwtVerify(token, jwks, {
    audience: 'authenticated',
    issuer: `${process.env.SUPABASE_URL}/auth/v1`
  })
    .then(({ payload }) => {
      req.user = { id: payload.sub, email: payload.email, role: payload.role };
      req.accessToken = token;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Invalid or expired session' });
    });
}
