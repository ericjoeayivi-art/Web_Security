import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticationMiddleware } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';

const router = Router();
router.use(authenticationMiddleware, requirePermission('backup.manage'));

router.get('/', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('backup_records')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    res.json({ data: data || [], provider: 'supabase' });
  } catch (error) {
    next(error);
  }
});

router.post('/run', async (_req, res) => {
  res.status(501).json({
    error: 'Supabase managed backups are configured in the Supabase dashboard. Manual provider backup execution is not attached yet.'
  });
});

export default router;
