import { Router } from 'express';
import { authenticationMiddleware } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';

const router = Router();
router.use(authenticationMiddleware);

router.get('/status', requirePermission('system.manage'), async (_req, res) => {
  res.json({
    provider: 'supabase',
    status: 'operational',
    local_database: 'not_used',
    pending_outbox: 0
  });
});

router.post('/run', requirePermission('system.manage'), async (_req, res) => {
  res.status(501).json({ error: 'Local synchronization is disabled. Supabase database operations are direct.' });
});

export default router;
