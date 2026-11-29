import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';

const router = Router();

router.get('/', async (req, res) => {
  if (!supabaseAdmin) {
    return res.status(503).json({
      status: 'degraded',
      database: 'unknown',
      application: 'operational'
    });
  }

  const started = Date.now();
  const { error } = await supabaseAdmin
    .from('system_settings')
    .select('setting_key')
    .limit(1);

  if (error) {
    return res.status(503).json({
      status: 'degraded',
      database: 'unavailable',
      application: 'operational',
      checked_at: new Date().toISOString()
    });
  }

  res.json({
    status: 'operational',
    database: 'operational',
    application: 'operational',
    database_latency_ms: Date.now() - started,
    checked_at: new Date().toISOString()
  });
});

export default router;
