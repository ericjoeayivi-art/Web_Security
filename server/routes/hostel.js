import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticationMiddleware } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';

const router = Router();
router.use(authenticationMiddleware);

const roomSchema = z.object({
  block_name: z.string().trim().min(1).max(100),
  room_number: z.string().trim().min(1).max(30),
  room_type: z.enum(['single', 'double', 'triple', 'dormitory']),
  capacity: z.number().int().min(1).max(20),
  monthly_rate: z.number().nonnegative(),
  status: z.enum(['available', 'occupied', 'maintenance', 'reserved']).default('available')
}).strict();

const residentSchema = z.object({
  full_name: z.string().trim().min(2).max(255),
  email: z.string().email().nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  student_id: z.string().trim().min(1).max(50).nullable().optional(),
  guardian_name: z.string().trim().max(255).nullable().optional(),
  guardian_phone: z.string().trim().max(30).nullable().optional(),
  emergency_contact: z.string().trim().max(255).nullable().optional(),
  emergency_phone: z.string().trim().max(30).nullable().optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).nullable().optional(),
  status: z.enum(['active', 'checked_out', 'pending', 'suspended']).default('active'),
  check_in_date: z.string().date().nullable().optional(),
  check_out_date: z.string().date().nullable().optional()
}).strict();

const allocationSchema = z.object({
  resident_id: z.string().uuid(),
  room_id: z.string().uuid(),
  bed_label: z.string().trim().max(30).nullable().optional(),
  allocated_from: z.string().date(),
  allocated_until: z.string().date().nullable().optional(),
  allocation_status: z.enum(['active', 'ended', 'cancelled']).default('active'),
  monthly_rate: z.number().nonnegative().nullable().optional()
}).strict();

const paymentSchema = z.object({
  resident_id: z.string().uuid(),
  allocation_id: z.string().uuid().nullable().optional(),
  amount: z.number().nonnegative(),
  payment_method: z.enum(['cash', 'bank_transfer', 'card', 'mobile_money']),
  payment_period: z.string().trim().max(100).nullable().optional(),
  payment_status: z.enum(['pending', 'paid', 'partially_paid', 'refunded', 'failed']).default('paid'),
  reference: z.string().trim().max(100).nullable().optional(),
  paid_at: z.string().datetime().nullable().optional()
}).strict();

const maintenanceSchema = z.object({
  room_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(255),
  description: z.string().trim().max(5000).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  status: z.enum(['open', 'assigned', 'in_progress', 'resolved', 'closed']).default('open'),
  assigned_to: z.string().uuid().nullable().optional()
}).strict();

async function audit(req, action, eventType, tableName, recordId, previousValues, newValues) {
  await supabaseAdmin.from('audit_logs').insert({
    user_id: req.user.id,
    action,
    event_type: eventType,
    table_name: tableName,
    record_id: recordId,
    previous_values: previousValues || null,
    new_values: newValues || null,
    ip_address: req.ip,
    user_agent: req.get('user-agent') || null,
    status: 'success'
  });
}

router.get('/summary', requirePermission('hostel.rooms.read'), async (req, res, next) => {
  try {
    const [rooms, residents, allocations, payments, maintenance] = await Promise.all([
      supabaseAdmin.from('hostel_rooms').select('room_id,status'),
      supabaseAdmin.from('hostel_residents').select('resident_id,status'),
      supabaseAdmin.from('hostel_allocations').select('allocation_id,allocation_status'),
      supabaseAdmin.from('hostel_payments').select('amount,payment_status'),
      supabaseAdmin.from('hostel_maintenance').select('maintenance_id,status,priority')
    ]);

    const error = [rooms, residents, allocations, payments, maintenance].find((result) => result.error)?.error;
    if (error) throw error;

    const roomRows = rooms.data || [];
    const residentRows = residents.data || [];
    const allocationRows = allocations.data || [];
    const paymentRows = payments.data || [];
    const maintenanceRows = maintenance.data || [];

    res.json({
      rooms: roomRows.length,
      availableRooms: roomRows.filter((room) => room.status === 'available').length,
      residents: residentRows.filter((resident) => resident.status === 'active').length,
      activeAllocations: allocationRows.filter((allocation) => allocation.allocation_status === 'active').length,
      outstandingPayments: paymentRows.filter((payment) => payment.payment_status !== 'paid').length,
      openMaintenance: maintenanceRows.filter((item) => !['resolved', 'closed'].includes(item.status)).length,
      urgentMaintenance: maintenanceRows.filter((item) => item.priority === 'urgent' && !['resolved', 'closed'].includes(item.status)).length,
      revenue: paymentRows.filter((payment) => payment.payment_status === 'paid').reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/rooms', requirePermission('hostel.rooms.read'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('hostel_rooms').select('*').order('block_name').order('room_number');
    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/rooms', requirePermission('hostel.rooms.manage'), async (req, res, next) => {
  const parsed = roomSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid room details' });
  const record = { room_id: randomUUID(), ...parsed.data, created_by: req.user.id, updated_by: req.user.id };
  try {
    const { data, error } = await supabaseAdmin.from('hostel_rooms').insert(record).select('*').single();
    if (error) throw error;
    await audit(req, 'create', 'hostel.room.created', 'hostel_rooms', record.room_id, null, record);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});

router.get('/residents', requirePermission('hostel.residents.read'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('hostel_residents').select('*').order('created_at', { ascending: false }).limit(500);
    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/residents', requirePermission('hostel.residents.manage'), async (req, res, next) => {
  const parsed = residentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resident details' });
  const record = { resident_id: randomUUID(), ...parsed.data, created_by: req.user.id, updated_by: req.user.id };
  try {
    const { data, error } = await supabaseAdmin.from('hostel_residents').insert(record).select('*').single();
    if (error) throw error;
    await audit(req, 'create', 'hostel.resident.created', 'hostel_residents', record.resident_id, null, record);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});

router.patch('/residents/:residentId', requirePermission('hostel.residents.manage'), async (req, res, next) => {
  if (!z.string().uuid().safeParse(req.params.residentId).success) return res.status(400).json({ error: 'Invalid resident identifier' });
  const parsed = residentSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resident update' });
  try {
    const { data: previousRows, error: previousError } = await supabaseAdmin.from('hostel_residents').select('*').eq('resident_id', req.params.residentId).limit(1);
    if (previousError) throw previousError;
    const previous = previousRows?.[0];
    if (!previous) return res.status(404).json({ error: 'Resident not found' });
    const update = { ...parsed.data, updated_by: req.user.id, updated_at: new Date().toISOString() };
    const { data, error } = await supabaseAdmin.from('hostel_residents').update(update).eq('resident_id', req.params.residentId).select('*').single();
    if (error) throw error;
    await audit(req, 'update', 'hostel.resident.updated', 'hostel_residents', req.params.residentId, previous, data);
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

router.get('/allocations', requirePermission('hostel.allocations.read'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hostel_allocations')
      .select('*, hostel_residents(full_name,student_id), hostel_rooms(block_name,room_number,room_type)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/allocations', requirePermission('hostel.allocations.manage'), async (req, res, next) => {
  const parsed = allocationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid allocation details' });
  const record = { allocation_id: randomUUID(), ...parsed.data, created_by: req.user.id, updated_by: req.user.id };
  try {
    const { data, error } = await supabaseAdmin.from('hostel_allocations').insert(record).select('*').single();
    if (error) throw error;
    await supabaseAdmin.from('hostel_rooms').update({ status: 'occupied', updated_by: req.user.id }).eq('room_id', record.room_id);
    await audit(req, 'create', 'hostel.allocation.created', 'hostel_allocations', record.allocation_id, null, record);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});

router.get('/payments', requirePermission('hostel.payments.read'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hostel_payments')
      .select('*, hostel_residents(full_name,student_id)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/payments', requirePermission('hostel.payments.manage'), async (req, res, next) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment details' });
  const record = { payment_id: randomUUID(), ...parsed.data, paid_at: parsed.data.paid_at || new Date().toISOString(), recorded_by: req.user.id };
  try {
    const { data, error } = await supabaseAdmin.from('hostel_payments').insert(record).select('*').single();
    if (error) throw error;
    await audit(req, 'create', 'hostel.payment.recorded', 'hostel_payments', record.payment_id, null, record);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});

router.get('/maintenance', requirePermission('hostel.maintenance.read'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hostel_maintenance')
      .select('*, hostel_rooms(block_name,room_number)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/maintenance', requirePermission('hostel.maintenance.manage'), async (req, res, next) => {
  const parsed = maintenanceSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid maintenance request' });
  const record = { maintenance_id: randomUUID(), ...parsed.data, reported_by: req.user.id };
  try {
    const { data, error } = await supabaseAdmin.from('hostel_maintenance').insert(record).select('*').single();
    if (error) throw error;
    await audit(req, 'create', 'hostel.maintenance.created', 'hostel_maintenance', record.maintenance_id, null, record);
    res.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});

router.get('/housekeeping', requirePermission('hostel.housekeeping.read'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hostel_housekeeping')
      .select('*, hostel_rooms(block_name,room_number)')
      .order('cleaning_date', { ascending: true });
    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    next(error);
  }
});

export default router;
