import { useEffect, useState } from 'react';
import DoctorQueue from './DoctorQueue.jsx';
import useLive from '../useLive.js';
import LicenseForm from './LicenseForm.jsx';
import VisitRecord from './VisitRecord.jsx';
import { api } from '../api.js';
import { dateTime, statusText } from '../format.js';

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function DoctorHome() {
  const [tab, setTab] = useState('');
  const [status, setStatus] = useState('');
  const [profile, setProfile] = useState(null);
  const [record, setRecord] = useState('');
  const [form, setForm] = useState({ days: [], startTime: '09:00', endTime: '12:00', slotMinutes: 15 });
  const [appointments, setAppointments] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/doctors/me')
      .then((me) => {
        setStatus(me.profile.status);
        setProfile(me.profile);
        const s = me.schedules[0];
        if (s) setForm({ days: me.schedules.map((x) => x.dayOfWeek), startTime: s.startTime, endTime: s.endTime, slotMinutes: s.slotMinutes });
      })
      .catch((e) => setError(e.message));
  }, []);

  useLive(() =>
    api('/appointments/mine').then((d) => setAppointments(d.appointments)).catch((e) => setError(e.message))
  );

  const toggle = (d) =>
    setForm({ ...form, days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] });
  const field = (name, label, type) => (
    <label>{label}
      <input type={type} required value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
    </label>
  );

  async function save(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const data = await api('/doctors/me/schedule', { method: 'PUT', body: { ...form, slotMinutes: Number(form.slotMinutes) } });
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    }
  }

  const approved = status === 'approved';
  const current = tab || (approved ? 'queue' : 'license');
  const tabs = [...(approved ? [['queue', "Today's queue"]] : []),
    ['appointments', 'Appointments'], ['schedule', 'Schedule'], ['license', 'License']];

  return (
    <>
      {status === 'pending' && <p className="notice">Your account is waiting for admin approval. Patients cannot book yet.</p>}
      {status === 'rejected' && <p className="notice">Your application was rejected. {profile?.rejectionReason && `Reason: ${profile.rejectionReason}`}</p>}

      <nav className="patient-nav" aria-label="Doctor menu">
        {tabs.map(([id, label]) => (
          <button key={id} className={current === id ? 'active' : ''} aria-current={current === id ? 'page' : undefined}
            onClick={() => { setTab(id); setMessage(''); setError(''); }}>{label}</button>
        ))}
      </nav>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <section className="cards">
        {current === 'queue' && <DoctorQueue />}

        {current === 'license' && profile && (
          <LicenseForm profile={{ ...profile, status }}
            onSent={() => { setTab('license'); setStatus('pending'); api('/doctors/me').then((d) => setProfile(d.profile)); }} />
        )}

        {current === 'schedule' && (
          <>
            <h2>Practice schedule (WIB)</h2>
            <form className="search" onSubmit={save}>
              <div className="row">
                {days.map((name, d) => (
                  <label key={name} className="check">
                    <input type="checkbox" checked={form.days.includes(d)} onChange={() => toggle(d)} />{name}
                  </label>
                ))}
              </div>
              {field('startTime', 'Start time', 'time')}
              {field('endTime', 'End time', 'time')}
              {field('slotMinutes', 'Minutes per patient', 'number')}
              <button>Save schedule</button>
            </form>
          </>
        )}

        {current === 'appointments' && (
          <>
            <h2>Patient appointments</h2>
            {appointments.length === 0 && <p>No patients have booked yet.</p>}
            <ul>
              {appointments.map((a) => (
                <li key={a.id}>
                  <div><strong>{a.patientName}</strong><span>{dateTime(a.slotStart)}</span></div>
                  <span className={`badge ${a.status}`}>{statusText[a.status]}</span>
                  {['in_progress', 'completed'].includes(a.status) && (
                    <button className="plain" onClick={() => setRecord(record === a.id ? '' : a.id)}>
                      {record === a.id ? 'Close record' : 'Visit record'}
                    </button>
                  )}
                  {record === a.id && <VisitRecord appointmentId={a.id} doctorId={a.doctorId} />}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
