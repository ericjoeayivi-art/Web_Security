import { useEffect, useState } from 'react';
import { BedDouble, Building2, CreditCard, Hammer, House, Plus, Search, Users } from 'lucide-react';
import api from '../../services/api.js';

const tabs = [
  { id: 'overview', label: 'Overview', icon: Building2 },
  { id: 'rooms', label: 'Rooms', icon: BedDouble },
  { id: 'residents', label: 'Residents', icon: Users },
  { id: 'allocations', label: 'Allocations', icon: House },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'maintenance', label: 'Maintenance', icon: Hammer }
];

export default function HostelPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [summary, setSummary] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [residents, setResidents] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [roomForm, setRoomForm] = useState({ block_name: '', room_number: '', room_type: 'double', capacity: 2, monthly_rate: '' });
  const [residentForm, setResidentForm] = useState({ full_name: '', email: '', phone: '', student_id: '', gender: 'prefer_not_to_say', status: 'active' });
  const [allocationForm, setAllocationForm] = useState({ resident_id: '', room_id: '', bed_label: '', allocated_from: new Date().toISOString().slice(0, 10) });
  const [paymentForm, setPaymentForm] = useState({ resident_id: '', allocation_id: '', amount: '', payment_method: 'mobile_money', payment_period: '', payment_status: 'paid' });
  const [maintenanceForm, setMaintenanceForm] = useState({ room_id: '', title: '', description: '', priority: 'medium', status: 'open' });

  async function loadAll() {
    setError('');
    try {
      const [summaryRes, roomsRes, residentsRes, allocationsRes, paymentsRes, maintenanceRes] = await Promise.all([
        api.get('/hostel/summary'),
        api.get('/hostel/rooms'),
        api.get('/hostel/residents'),
        api.get('/hostel/allocations'),
        api.get('/hostel/payments'),
        api.get('/hostel/maintenance')
      ]);
      setSummary(summaryRes.data);
      setRooms(roomsRes.data.data || []);
      setResidents(residentsRes.data.data || []);
      setAllocations(allocationsRes.data.data || []);
      setPayments(paymentsRes.data.data || []);
      setMaintenance(maintenanceRes.data.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load hostel data');
    }
  }

  useEffect(() => { loadAll(); }, []);

  async function submitRoom(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/hostel/rooms', { ...roomForm, capacity: Number(roomForm.capacity), monthly_rate: Number(roomForm.monthly_rate) });
      setRoomForm({ block_name: '', room_number: '', room_type: 'double', capacity: 2, monthly_rate: '' });
      setNotice('Room added successfully.');
      await loadAll();
    } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to add room'); }
    finally { setBusy(false); }
  }

  async function submitResident(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/hostel/residents', residentForm);
      setResidentForm({ full_name: '', email: '', phone: '', student_id: '', gender: 'prefer_not_to_say', status: 'active' });
      setNotice('Resident registered successfully.');
      await loadAll();
    } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to register resident'); }
    finally { setBusy(false); }
  }

  async function submitAllocation(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/hostel/allocations', allocationForm);
      setAllocationForm({ resident_id: '', room_id: '', bed_label: '', allocated_from: new Date().toISOString().slice(0, 10) });
      setNotice('Room allocation completed.');
      await loadAll();
    } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to allocate room'); }
    finally { setBusy(false); }
  }

  async function submitPayment(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/hostel/payments', { ...paymentForm, amount: Number(paymentForm.amount), allocation_id: paymentForm.allocation_id || null });
      setPaymentForm({ resident_id: '', allocation_id: '', amount: '', payment_method: 'mobile_money', payment_period: '', payment_status: 'paid' });
      setNotice('Payment recorded successfully.');
      await loadAll();
    } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to record payment'); }
    finally { setBusy(false); }
  }

  async function submitMaintenance(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/hostel/maintenance', { ...maintenanceForm, room_id: maintenanceForm.room_id || null });
      setMaintenanceForm({ room_id: '', title: '', description: '', priority: 'medium', status: 'open' });
      setNotice('Maintenance request submitted.');
      await loadAll();
    } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to submit maintenance request'); }
    finally { setBusy(false); }
  }

  const filteredResidents = residents.filter((resident) => `${resident.full_name} ${resident.student_id || ''} ${resident.phone || ''}`.toLowerCase().includes(search.toLowerCase()));
  const filteredRooms = rooms.filter((room) => `${room.block_name} ${room.room_number}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <main className="dashboard-shell hostel-shell">
      <header className="topbar">
        <div><p className="eyebrow">Accommodation operations</p><h1>Hostel Management</h1></div>
      </header>

      {error && <div className="status-banner error">{error}</div>}
      {notice && <div className="status-banner success">{notice}</div>}

      <nav className="hostel-tabs" aria-label="Hostel sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} className={activeTab === id ? 'active' : ''} onClick={() => setActiveTab(id)}>
            <Icon size={17} /> {label}
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <>
          <section className="dashboard-metrics hostel-metrics">
            <article className="metric-card"><div className="metric-icon blue"><Building2 size={20} /></div><span>Total rooms</span><strong>{summary?.rooms ?? '—'}</strong></article>
            <article className="metric-card"><div className="metric-icon green"><BedDouble size={20} /></div><span>Available rooms</span><strong>{summary?.availableRooms ?? '—'}</strong></article>
            <article className="metric-card"><div className="metric-icon amber"><Users size={20} /></div><span>Active residents</span><strong>{summary?.residents ?? '—'}</strong></article>
            <article className="metric-card"><div className="metric-icon violet"><CreditCard size={20} /></div><span>Recorded revenue</span><strong>{Number(summary?.revenue || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></article>
          </section>
          <section className="dashboard-columns">
            <article className="data-panel"><div className="section-heading"><div><p className="eyebrow">Occupancy</p><h2>Active allocations</h2></div><span className="count-pill">{summary?.activeAllocations ?? 0}</span></div><div className="pending-grid"><div>Outstanding payments <strong>{summary?.outstandingPayments ?? 0}</strong></div><div>Open maintenance <strong>{summary?.openMaintenance ?? 0}</strong></div><div>Urgent maintenance <strong>{summary?.urgentMaintenance ?? 0}</strong></div></div></article>
            <article className="data-panel"><div className="section-heading"><div><p className="eyebrow">Priority queue</p><h2>Maintenance</h2></div></div>{maintenance.slice(0, 5).map((item) => <div className="activity-row" key={item.maintenance_id}><span className={`activity-dot ${item.priority === 'urgent' ? 'failure' : ''}`} /><div><strong>{item.title}</strong><small>{item.status} · {item.priority}</small></div></div>)}</article>
          </section>
        </>
      )}

      {activeTab === 'rooms' && (
        <section className="data-panel">
          <div className="section-heading"><div><p className="eyebrow">Inventory</p><h2>Rooms</h2></div><div className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search rooms" /></div></div>
          <form className="inline-form hostel-room-form" onSubmit={submitRoom}>
            <label>Block<input value={roomForm.block_name} onChange={(event) => setRoomForm({ ...roomForm, block_name: event.target.value })} required /></label>
            <label>Room number<input value={roomForm.room_number} onChange={(event) => setRoomForm({ ...roomForm, room_number: event.target.value })} required /></label>
            <label>Type<select value={roomForm.room_type} onChange={(event) => setRoomForm({ ...roomForm, room_type: event.target.value })}><option>single</option><option>double</option><option>triple</option><option>dormitory</option></select></label>
            <label>Capacity<input type="number" min="1" value={roomForm.capacity} onChange={(event) => setRoomForm({ ...roomForm, capacity: event.target.value })} required /></label>
            <label>Monthly rate<input type="number" min="0" step="0.01" value={roomForm.monthly_rate} onChange={(event) => setRoomForm({ ...roomForm, monthly_rate: event.target.value })} required /></label>
            <button type="submit" disabled={busy}><Plus size={16} /> Add room</button>
          </form>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Room</th><th>Type</th><th>Capacity</th><th>Rate</th><th>Status</th></tr></thead><tbody>{filteredRooms.map((room) => <tr key={room.room_id}><td><strong>{room.block_name} · {room.room_number}</strong></td><td>{room.room_type}</td><td>{room.capacity}</td><td>{Number(room.monthly_rate).toLocaleString()}</td><td><span className={`state-pill ${room.status}`}>{room.status}</span></td></tr>)}</tbody></table></div>
        </section>
      )}

      {activeTab === 'residents' && (
        <section className="data-panel">
          <div className="section-heading"><div><p className="eyebrow">People</p><h2>Residents</h2></div><div className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search residents" /></div></div>
          <form className="inline-form hostel-room-form" onSubmit={submitResident}>
            <label>Full name<input value={residentForm.full_name} onChange={(event) => setResidentForm({ ...residentForm, full_name: event.target.value })} required /></label>
            <label>Email<input type="email" value={residentForm.email} onChange={(event) => setResidentForm({ ...residentForm, email: event.target.value })} /></label>
            <label>Phone<input value={residentForm.phone} onChange={(event) => setResidentForm({ ...residentForm, phone: event.target.value })} /></label>
            <label>Student ID<input value={residentForm.student_id} onChange={(event) => setResidentForm({ ...residentForm, student_id: event.target.value })} /></label>
            <button type="submit" disabled={busy}><Plus size={16} /> Register</button>
          </form>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Resident</th><th>Student ID</th><th>Contact</th><th>Status</th></tr></thead><tbody>{filteredResidents.map((resident) => <tr key={resident.resident_id}><td><strong>{resident.full_name}</strong></td><td>{resident.student_id || '—'}</td><td><small>{resident.email || '—'} · {resident.phone || '—'}</small></td><td><span className={`state-pill ${resident.status}`}>{resident.status}</span></td></tr>)}</tbody></table></div>
        </section>
      )}

      {activeTab === 'allocations' && (
        <section className="data-panel"><div className="section-heading"><div><p className="eyebrow">Assignments</p><h2>Room allocations</h2></div></div>
          <form className="inline-form hostel-room-form" onSubmit={submitAllocation}><label>Resident<select value={allocationForm.resident_id} onChange={(event) => setAllocationForm({ ...allocationForm, resident_id: event.target.value })} required><option value="">Select resident</option>{residents.map((resident) => <option key={resident.resident_id} value={resident.resident_id}>{resident.full_name}</option>)}</select></label><label>Room<select value={allocationForm.room_id} onChange={(event) => setAllocationForm({ ...allocationForm, room_id: event.target.value })} required><option value="">Select room</option>{rooms.map((room) => <option key={room.room_id} value={room.room_id}>{room.block_name} · {room.room_number}</option>)}</select></label><label>Bed<label><input value={allocationForm.bed_label} onChange={(event) => setAllocationForm({ ...allocationForm, bed_label: event.target.value })} placeholder="A1" /></label></label><label>From date<input type="date" value={allocationForm.allocated_from} onChange={(event) => setAllocationForm({ ...allocationForm, allocated_from: event.target.value })} required /></label><button type="submit" disabled={busy}><Plus size={16} /> Allocate</button></form>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Resident</th><th>Room</th><th>Bed</th><th>From</th><th>Status</th></tr></thead><tbody>{allocations.map((item) => <tr key={item.allocation_id}><td><strong>{item.hostel_residents?.full_name}</strong></td><td>{item.hostel_rooms ? `${item.hostel_rooms.block_name} · ${item.hostel_rooms.room_number}` : '—'}</td><td>{item.bed_label || '—'}</td><td>{item.allocated_from}</td><td><span className={`state-pill ${item.allocation_status}`}>{item.allocation_status}</span></td></tr>)}</tbody></table></div>
        </section>
      )}

      {activeTab === 'payments' && (
        <section className="data-panel"><div className="section-heading"><div><p className="eyebrow">Accounts</p><h2>Payments</h2></div></div>
          <form className="inline-form hostel-room-form" onSubmit={submitPayment}><label>Resident<select value={paymentForm.resident_id} onChange={(event) => setPaymentForm({ ...paymentForm, resident_id: event.target.value })} required><option value="">Select resident</option>{residents.map((resident) => <option key={resident.resident_id} value={resident.resident_id}>{resident.full_name}</option>)}</select></label><label>Amount<input type="number" min="0" step="0.01" value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} required /></label><label>Method<select value={paymentForm.payment_method} onChange={(event) => setPaymentForm({ ...paymentForm, payment_method: event.target.value })}><option>cash</option><option>bank_transfer</option><option>card</option><option>mobile_money</option></select></label><label>Period<input value={paymentForm.payment_period} onChange={(event) => setPaymentForm({ ...paymentForm, payment_period: event.target.value })} placeholder="December 2026" /></label><button type="submit" disabled={busy}><Plus size={16} /> Record</button></form>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Resident</th><th>Amount</th><th>Method</th><th>Period</th><th>Status</th></tr></thead><tbody>{payments.map((item) => <tr key={item.payment_id}><td><strong>{item.hostel_residents?.full_name}</strong></td><td>{Number(item.amount).toLocaleString()}</td><td>{item.payment_method}</td><td>{item.payment_period || '—'}</td><td><span className={`state-pill ${item.payment_status}`}>{item.payment_status}</span></td></tr>)}</tbody></table></div>
        </section>
      )}

      {activeTab === 'maintenance' && (
        <section className="data-panel"><div className="section-heading"><div><p className="eyebrow">Facilities</p><h2>Maintenance requests</h2></div></div>
          <form className="inline-form hostel-room-form" onSubmit={submitMaintenance}><label>Room<select value={maintenanceForm.room_id} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, room_id: event.target.value })}><option value="">General / no room</option>{rooms.map((room) => <option key={room.room_id} value={room.room_id}>{room.block_name} · {room.room_number}</option>)}</select></label><label>Issue<input value={maintenanceForm.title} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, title: event.target.value })} required /></label><label>Priority<select value={maintenanceForm.priority} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, priority: event.target.value })}><option>low</option><option>medium</option><option>high</option><option>urgent</option></select></label><label>Details<input value={maintenanceForm.description} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, description: event.target.value })} /></label><button type="submit" disabled={busy}><Plus size={16} /> Submit</button></form>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Issue</th><th>Room</th><th>Priority</th><th>Status</th></tr></thead><tbody>{maintenance.map((item) => <tr key={item.maintenance_id}><td><strong>{item.title}</strong><small>{item.description || 'No details'}</small></td><td>{item.hostel_rooms ? `${item.hostel_rooms.block_name} · ${item.hostel_rooms.room_number}` : 'General'}</td><td><span className={`state-pill ${item.priority}`}>{item.priority}</span></td><td><span className={`state-pill ${item.status}`}>{item.status}</span></td></tr>)}</tbody></table></div>
        </section>
      )}
    </main>
  );
}
