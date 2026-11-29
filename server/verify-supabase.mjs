import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABATE_URL || process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.log(JSON.stringify({ status: 'configuration_missing' }));
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const result = await supabase
  .from('system_settings')
  .select('setting_key')
  .limit(1);

console.log(JSON.stringify({
  status: result.error ? 'database_error' : 'operational',
  status_code: result.status,
  error: result.error?.message || null
}));

if (result.error) process.exit(1);
