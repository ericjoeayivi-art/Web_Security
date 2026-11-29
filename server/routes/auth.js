import { Router } from 'express';
import { authenticationMiddleware } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';

const router = Router();

router.post('/session/verify', authenticationMiddleware, async (req, res, next) => {
  try {
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, avatar_url, account_status, last_login_at')
      .eq('id', req.user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return res.status(403).json({ error: 'User profile not found' });
    }

    if (profile.account_status === 'suspended') {
      return res.status(403).json({ error: 'This account has been suspended' });
    }

    const { data: roleAssignments, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('roles(role_name)')
      .eq('user_id', req.user.id);

    if (roleError) throw roleError;

    const roles = (roleAssignments || [])
      .map((assignment) => assignment.roles?.role_name)
      .filter(Boolean);

    res.json({
      user: {
        id: profile.id,
        email: profile.email,
        fullName: profile.full_name,
        avatarUrl: profile.avatar_url,
        accountStatus: profile.account_status,
        roles
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
