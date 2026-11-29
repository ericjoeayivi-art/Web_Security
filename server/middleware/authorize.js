import { supabaseAdmin } from '../config/supabase.js';

export function requirePermission(permissionKey) {
  return async (req, res, next) => {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!supabaseAdmin) {
      return res.status(500).json({ error: 'Database administration client is not configured' });
    }

    const { data, error } = await supabaseAdmin.rpc('has_permission', {
      required_permission: permissionKey
    }).maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'Unable to verify permission' });
    }

    if (data !== true) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    next();
  };
}
