import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { dateTime, statusText, today } from '../format.js';
import SlotPicker from './SlotPicker.jsx';
import Documents from './Documents.jsx';
import PatientQueue from './PatientQueue.jsx';
import useLive from '../useLive.js';
import PatientRecords from './PatientRecords.jsx';

export default function PatientHome() {
  const [tab, setTab] = useState('find');
  const [query, setQuery] = useState({ specialty: '', clinic: '', date: '' });
  const [doctors, setDoctors] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [open, setOpen] = useState('');
  const [moving, setMoving] = useState('');
  const [files, setFiles] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(
    () => api('/appointments/mine').then((d) => setAppointments(d.appointments)).catch((e) => setError(e.message)),
    []
  );

  async function search(e) {
    e?.preventDefault();
    setError('');
    setOpen('');
    const params = new URLSearchParams(Object.entries(query).filter(([, v]) => v));
    try {
      setDoctors((await api(`/doctors?${params}`)).doctors);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { search(); }, []);
  useLive(load);

  async function book(doctorId, slotStart) {
    await api('/appointments', { body: { doctorId, slotStart } });
    setMessage(`Booked: ${dateTime(slotStart)}`);
    setOpen('');
    await load();
  }
  async function reschedule(id, slotStart) {
    await api(`/appointments/${id}/reschedule`, { method: 'PATCH', body: { slotStart } });
    setMessage(`Moved to ${dateTime(slotStart)}`);
    setMoving('');
    await load();
  }
  async function cancel(id) {
    setError('');
    try {
      await api(`/appointments/${id}/cancel`, { method: 'PATCH' });
      setMessage('Appointment cancelled');
    } catch (e) {
      setError(e.message);
    }
    await load();
  }

  const field = (name, label, type = 'text') => (
    <label>{label}
      <input type={type} value={query[name]} min={type === 'date' ? today() : undefined}
        onChange={(e) => setQuery({ ...query, [name]: e.target.value })} />
    </label>
  );
  const go = (id) => { setTab(id); setMessage(''); setError(''); };
  const tabs = [['find', 'Find a doctor'], ['appointments', 'My appointments'], ['records', 'Visit records']];

  return (
    <>
      <PatientQueue />

      <nav className="patient-nav" aria-label="Patient menu">
        {tabs.map(([id, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined}
            onClick={() => go(id)}>{label}</button>
        ))}
      </nav>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {tab === 'find' && (
        <section className="cards">
          <h2>Find a doctor</h2>
          <form className="search" onSubmit={search}>
            {field('specialty', 'Specialty')}
            {field('clinic', 'Clinic')}
            {field('date', 'Available on', 'date')}
            <button>Search</button>
          </form>
          {doctors?.length === 0 && <p>No doctors match. Try a different search.</p>}
          <ul>
            {doctors?.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>{d.name}</strong>
                  <span>{d.specialty}{d.clinic && `, ${d.clinic}`}</span>
                  <span>In person, {d.fee != null ? `Rp${d.fee.toLocaleString('id-ID')}` : 'fee not listed'}</span>
                </div>
                <button onClick={() => setOpen(open === d.id ? '' : d.id)}>{open === d.id ? 'Close' : 'View schedule'}</button>
                {open === d.id && <SlotPicker doctorId={d.id} initialDate={query.date} action="Book" onPick={(s) => book(d.id, s)} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'appointments' && (
        <section className="cards">
          <h2>My appointments</h2>
          {appointments.length === 0 && <p>You have no appointments yet. Choose "Find a doctor" to book one.</p>}
          <ul>
            {appointments.map((a) => (
              <li key={a.id}>
                <div>
                  <strong>{a.doctorName}</strong>
                  <span>{dateTime(a.slotStart)}</span>
                  <span className={`badge ${a.status}`}>{statusText[a.status]}</span>
                </div>
                <div className="row">
                  {a.status === 'booked' && new Date(a.slotStart) > new Date() && (
                    <>
                      <button className="plain" onClick={() => setMoving(moving === a.id ? '' : a.id)}>
                        {moving === a.id ? 'Close' : 'Reschedule'}
                      </button>
                      <button className="plain danger" onClick={() => cancel(a.id)}>Cancel appointment</button>
                    </>
                  )}
                  {a.status !== 'cancelled' && (
                    <button className="plain" onClick={() => setFiles(files === a.id ? '' : a.id)}>
                      {files === a.id ? 'Close files' : 'Files'}
                    </button>
                  )}
                </div>
                {files === a.id && <Documents appointmentId={a.id} canUpload={['booked', 'checked_in'].includes(a.status)} />}
                {moving === a.id && <SlotPicker doctorId={a.doctorId} action="Move to" onPick={(s) => reschedule(a.id, s)} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'records' && <section className="cards"><PatientRecords /></section>}
    </>
  );
}
