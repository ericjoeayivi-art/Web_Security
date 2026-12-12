import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { authenticationMiddleware } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { supabaseAdmin } from '../config/supabase.js';

const router = Router();

const securityEventSchema = z.object({
  event_type: z.string().trim().min(1).max(100),
  severity: z.enum(['info', 'low', 'medium', 'high', 'critical']),
  description: z.string().trim().min(1).max(5000),
  metadata: z.record(z.unknown()).default({})
}).strict();

const backupRecordSchema = z.object({
  backup_name: z.string().trim().min(1).max(255),
  backup_type: z.enum(['manual', 'scheduled']),
  storage_location: z.enum(['supabase', 'google_drive', 'local']),
  file_size: z.number().int().nonnegative().default(0),
  checksum: z.string().max(255).nullable().optional(),
  backup_status: z.enum(['pending', 'completed', 'failed']),
  verification_status: z.enum(['not_verified', 'verified', 'failed', 'checksum_mismatch']).default('not_verified'),
  retention_date: z.string().datetime().nullable().optional()
}).strict();

const backupSettingsSchema = z.object({
  enabled: z.boolean(),
  schedule: z.string().trim().min(1).max(100),
  retention_days: z.number().int().positive(),
  local_enabled: z.boolean(),
  google_drive_enabled: z.boolean(),
  supabase_enabled: z.boolean(),
  encryption_required: z.boolean()
}).strict();

const systemSettingSchema = z.object({
  setting_value: z.custom((value) => value !== undefined, 'Setting value is required'),
  description: z.string().max(5000).nullable().optional()
}).strict();

router.use(authenticationMiddleware);
router.use((req, res, next) => {
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Supabase storage is not configured' });
  }
  next();
});

function respondWithStorageError(error, next) {
  if (!error.status && error.code) error.status = 503;
  next(error);
}

async function listRows(tableName, orderColumn, limit = 500) {
  const { data, error } = await supabaseAdmin
    .from(tableName)
    .select('*')
    .order(orderColumn, { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

router.get('/audit-logs', requirePermission('audit.read'), async (req, res, next) => {
  try {
    res.json({ data: await listRows('audit_logs', 'timestamp') });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.get('/security-events', requirePermission('security.read'), async (req, res, next) => {
  try {
    res.json({ data: await listRows('security_events', 'created_at') });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.post('/security-events', requirePermission('security.manage'), async (req, res, next) => {
  const parsed = securityEventSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid security event' });
  }

  const record = {
    event_id: randomUUID(),
    user_id: req.user.id,
    event_type: parsed.data.event_type,
    severity: parsed.data.severity,
    description: parsed.data.description,
    ip_address: req.ip,
    user_agent: req.get('user-agent') || null,
    metadata: parsed.data.metadata,
    resolved: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  try {
    const { error } = await supabaseAdmin.from('security_events').insert(record);
    if (error) throw error;
    await supabaseAdmin.from('audit_logs').insert({
      user_id: req.user.id,
      action: 'create',
      event_type: 'security_event.created',
      table_name: 'security_events',
      record_id: record.event_id,
      new_values: record,
      ip_address: req.ip,
      user_agent: req.get('user-agent') || null,
      status: 'success'
    });
    res.status(201).json({ data: record });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.get('/backup-records', requirePermission('backup.read'), async (req, res, next) => {
  try {
    res.json({ data: await listRows('backup_records', 'created_at') });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.post('/backup-records', requirePermission('backup.create'), async (req, res, next) => {
  const parsed = backupRecordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid backup record' });
  }

  const now = new Date().toISOString();
  const record = {
    ...parsed.data,
    backup_id: randomUUID(),
    checksum: parsed.data.checksum ?? null,
    created_by: req.user.id,
    created_at: now,
    updated_at: now,
    retention_date: parsed.data.retention_date ?? null
  };

  try {
    const { error } = await supabaseAdmin.from('backup_records').insert(record);
    if (error) throw error;
    await supabaseAdmin.from('audit_logs').insert({
      user_id: req.user.id,
      action: 'create',
      event_type: 'backup_record.created',
      table_name: 'backup_records',
      record_id: record.backup_id,
      new_values: record,
      ip_address: req.ip,
      user_agent: req.get('user-agent') || null,
      status: 'success'
    });
    res.status(201).json({ data: record });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.get('/backup-settings', requirePermission('settings.read'), async (req, res, next) => {
  try {
    res.json({ data: await listRows('backup_settings', 'updated_at') });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.put('/backup-settings/:settingId', requirePermission('settings.update'), async (req, res, next) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.settingId)) {
    return res.status(400).json({ error: 'Invalid backup settings identifier' });
  }
  const parsed = backupSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid backup settings' });
  }

  try {
    const { data: previousRows, error: previousError } = await supabaseAdmin
      .from('backup_settings')
      .select('*')
      .eq('setting_id', req.params.settingId)
      .limit(1);
    if (previousError) throw previousError;
    const previous = previousRows?.[0];
    if (!previous) return res.status(404).json({ error: 'Backup settings record not found' });

    const updatedRecord = {
      ...previous,
      ...parsed.data,
      updated_by: req.user.id,
      updated_at: new Date().toISOString()
    };
    const { error } = await supabaseAdmin
      .from('backup_settings')
      .update(updatedRecord)
      .eq('setting_id', req.params.settingId);
    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      user_id: req.user.id,
      action: 'update',
      event_type: 'backup_settings.updated',
      table_name: 'backup_settings',
      record_id: req.params.settingId,
      previous_values: previous,
      new_values: updatedRecord,
      ip_address: req.ip,
      user_agent: req.get('user-agent') || null,
      status: 'success'
    });
    res.json({ data: updatedRecord });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.get('/system-settings', requirePermission('settings.read'), async (req, res, next) => {
  try {
    res.json({ data: await listRows('system_settings', 'updated_at') });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

router.put('/system-settings/:settingKey', requirePermission('settings.update'), async (req, res, next) => {
  const settingKey = req.params.settingKey.trim();
  if (!settingKey || settingKey.length > 100) {
    return res.status(400).json({ error: 'Invalid system setting key' });
  }
  const parsed = systemSettingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid system setting' });
  }

  try {
    const { data: previousRows } = await supabaseAdmin
      .from('system_settings')
      .select('*')
      .eq('setting_key', settingKey)
      .limit(1);
    const previous = previousRows?.[0];
    const updatedRecord = {
      setting_key: settingKey,
      setting_value: parsed.data.setting_value,
      description: parsed.data.description ?? previous?.description ?? null,
      updated_by: req.user.id,
      updated_at: new Date().toISOString()
    };
    const { error } = await supabaseAdmin
      .from('system_settings')
      .upsert(updatedRecord, { onConflict: 'setting_key' });
    if (error) throw error;

    await supabaseAdmin.from('audit_logs').insert({
      user_id: req.user.id,
      action: previous ? 'update' : 'create',
      event_type: previous ? 'system_setting.updated' : 'system_setting.created',
      table_name: 'system_settings',
      record_id: settingKey,
      previous_values: previous || null,
      new_values: updatedRecord,
      ip_address: req.ip,
      user_agent: req.get('user-agent') || null,
      status: 'success'
    });
    res.json({ data: updatedRecord });
  } catch (error) {
    respondWithStorageError(error, next);
  }
});

export default router;
