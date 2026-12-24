import { useEffect, useState } from 'react';
import DoctorQueue from './DoctorQueue.jsx';
import useLive from '../useLive.js';
import LicenseForm from './LicenseForm.jsx';
import VisitRecord from './VisitRecord.jsx';
import { api } from '../api.js';
import { dateTime, statusText } from '../format.js';

const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function DoctorHome() {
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

  return (
    <>
      {status === 'pending' && <p className="notice">Akunmu menunggu persetujuan admin. Pasien belum bisa memesan.</p>}
      {status === 'rejected' && <p className="notice">Pengajuanmu ditolak. Hubungi admin.</p>}
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {status === 'approved' && <DoctorQueue />}

      {profile && (
        <LicenseForm profile={{ ...profile, status }}
          onSent={() => { setStatus('pending'); api('/doctors/me').then((d) => setProfile(d.profile)); }} />
      )}

      <h2>Jadwal praktik (WIB)</h2>
      <form className="search" onSubmit={save}>
        <div className="row">
          {days.map((name, d) => (
            <label key={name} className="check">
              <input type="checkbox" checked={form.days.includes(d)} onChange={() => toggle(d)} />{name}
            </label>
          ))}
        </div>
        {field('startTime', 'Jam mulai', 'time')}
        {field('endTime', 'Jam selesai', 'time')}
        {field('slotMinutes', 'Menit per pasien', 'number')}
        <button>Simpan jadwal</button>
      </form>

      <h2>Janji temu pasien</h2>
      {appointments.length === 0 && <p>Belum ada pasien yang memesan.</p>}
      <ul>
        {appointments.map((a) => (
          <li key={a.id}>
            <div><strong>{a.patientName}</strong><span>{dateTime(a.slotStart)}</span></div>
            <span>{statusText[a.status]}</span>
            {['in_progress', 'completed'].includes(a.status) && (
              <button className="plain" onClick={() => setRecord(record === a.id ? '' : a.id)}>
                {record === a.id ? 'Tutup catatan' : 'Catatan'}
              </button>
            )}
            {record === a.id && <VisitRecord appointmentId={a.id} doctorId={a.doctorId} />}
          </li>
        ))}
      </ul>
    </>
  );
}
