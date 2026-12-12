import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';

const router = Router();

router.get('/', async (req, res) => {
  let database = 'unknown';
  let databaseLatency;

  if (supabaseAdmin) {
    const started = Date.now();
    const { error } = await supabaseAdmin
      .from('system_settings')
      .select('setting_key')
      .limit(1);

    if (!error) {
      database = 'operational';
      databaseLatency = Date.now() - started;
    } else {
      database = 'unavailable';
    }
  }

  const response = {
    status: database === 'operational' ? 'operational' : 'degraded',
    database,
    application: 'operational',
    local_database: 'not_used',
    checked_at: new Date().toISOString()
  };
  if (databaseLatency !== undefined) response.database_latency_ms = databaseLatency;

  res.status(database === 'operational' ? 200 : 503).json(response);
});

export default router;
