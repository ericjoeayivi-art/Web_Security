import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticationMiddleware } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';

const router = Router();

router.get('/summary', authenticationMiddleware, requirePermission('reports.read'), async (req, res, next) => {
  try {
    const [active, suspended, pending, recentActivity, backup] = await Promise.all([
      supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }).eq('account_status', 'active'),
      supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }).eq('account_status', 'suspended'),
      supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }).eq('account_status', 'pending_verification'),
      supabaseAdmin.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(8),
      supabaseAdmin.from('backup_records').select('*').order('created_at', { ascending: false }).limit(1)
    ]);

    const firstError = [active, suspended, pending, recentActivity, backup]
      .find((result) => result.error)?.error;
    if (firstError) throw firstError;

    res.json({
      userCounts: {
        active: active.count || 0,
        suspended: suspended.count || 0,
        pending_verification: pending.count || 0
      },
      activeInputers: active.count || 0,
      pendingSync: 0,
      roles: req.auth.roles,
      mfaEnabled: req.user.mfaEnabled,
      recentActivity: recentActivity.data || [],
      lastBackup: backup.data?.[0] || null
    });
  } catch (error) {
    next(error);
  }
});

export default router;
