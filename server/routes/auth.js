import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticationMiddleware } from '../middleware/auth.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' }
});

const emailSchema = z.string().trim().email().max(255);

router.get('/session', authenticationMiddleware, async (req, res) => {
  res.json({ user: req.user });
});

router.post('/mfa/complete', authenticationMiddleware, async (req, res, next) => {
  const method = req.body?.method;
  if (!['totp', 'email'].includes(method)) {
    return res.status(400).json({ error: 'Invalid MFA method' });
  }

  try {
    const { error } = await supabaseAdmin
      .from('profiles')
      .update({
        mfa_verified_at: new Date().toISOString(),
        mfa_method: method
      })
      .eq('id', req.user.id);

    if (error) throw error;
    res.json({ message: 'Two-factor verification completed', method });
  } catch (error) {
    next(error);
  }
});

router.post('/register', loginLimiter, async (req, res, next) => {
  const parsed = z.object({
    fullName: z.string().trim().min(2).max(255),
    email: emailSchema,
    password: z.string().min(12).max(128)
  }).strict().safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details' });
  }

  try {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: false,
      user_metadata: { full_name: parsed.data.fullName }
    });
    if (error) throw error;
    res.status(201).json({ user: data.user });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', authenticationMiddleware, async (req, res, next) => {
  try {
    await supabaseAdmin
      .from('profiles')
      .update({ mfa_verified_at: null, mfa_method: null })
      .eq('id', req.user.id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.post('/recovery', loginLimiter, async (req, res, next) => {
  const parsed = z.object({ email: emailSchema }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a valid email address' });

  try {
    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173'}/recover`
    });
    if (error) throw error;
    res.json({ message: 'If the account exists, a password reset email has been sent.' });
  } catch (error) {
    next(error);
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  res.status(501).json({
    error: 'Supabase password login is handled by the Supabase client in the browser'
  });
});

export default router;
