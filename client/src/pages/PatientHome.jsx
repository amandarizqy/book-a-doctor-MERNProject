import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { dateTime, statusText, today } from '../format.js';
import SlotPicker from './SlotPicker.jsx';
import Documents from './Documents.jsx';
import PatientQueue from './PatientQueue.jsx';
import useLive from '../useLive.js';
import PatientRecords from './PatientRecords.jsx';

export default function PatientHome() {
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
    setMessage(`Berhasil dipesan: ${dateTime(slotStart)}`);
    setOpen('');
    await load();
  }
  async function reschedule(id, slotStart) {
    await api(`/appointments/${id}/reschedule`, { method: 'PATCH', body: { slotStart } });
    setMessage(`Jadwal dipindah ke ${dateTime(slotStart)}`);
    setMoving('');
    await load();
  }
  async function cancel(id) {
    setError('');
    try {
      await api(`/appointments/${id}/cancel`, { method: 'PATCH' });
      setMessage('Janji temu dibatalkan');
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

  return (
    <>
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <PatientQueue />

      <h2>Cari dokter</h2>
      <form className="search" onSubmit={search}>
        {field('specialty', 'Spesialisasi')}
        {field('clinic', 'Klinik')}
        {field('date', 'Tersedia tanggal', 'date')}
        <button>Cari</button>
      </form>
      {doctors?.length === 0 && <p>Tidak ada dokter yang cocok. Ubah pencarian.</p>}
      <ul>
        {doctors?.map((d) => (
          <li key={d.id}>
            <div>
              <strong>{d.name}</strong>
              <span>{d.specialty}{d.clinic && `, ${d.clinic}`}</span>
              <span>Tatap muka, {d.fee != null ? `Rp${d.fee.toLocaleString('id-ID')}` : 'biaya belum diisi'}</span>
            </div>
            <button onClick={() => setOpen(open === d.id ? '' : d.id)}>{open === d.id ? 'Tutup' : 'Lihat jadwal'}</button>
            {open === d.id && <SlotPicker doctorId={d.id} initialDate={query.date} action="Pesan" onPick={(s) => book(d.id, s)} />}
          </li>
        ))}
      </ul>

      <PatientRecords />

      <h2>Janji temu saya</h2>
      {appointments.length === 0 && <p>Belum ada janji temu. Cari dokter di atas untuk memesan.</p>}
      <ul>
        {appointments.map((a) => (
          <li key={a.id}>
            <div>
              <strong>{a.doctorName}</strong>
              <span>{dateTime(a.slotStart)}</span>
              <span>{statusText[a.status]}</span>
            </div>
            {a.status === 'booked' && new Date(a.slotStart) > new Date() && (
              <div className="row">
                <button className="plain" onClick={() => setMoving(moving === a.id ? '' : a.id)}>
                  {moving === a.id ? 'Tutup' : 'Ubah jadwal'}
                </button>
                <button className="plain" onClick={() => cancel(a.id)}>Batalkan janji</button>
              </div>
            )}
            {a.status !== 'cancelled' && (
              <button className="plain" onClick={() => setFiles(files === a.id ? '' : a.id)}>
                {files === a.id ? 'Tutup file' : 'File'}
              </button>
            )}
            {files === a.id && <Documents appointmentId={a.id} canUpload={['booked', 'checked_in'].includes(a.status)} />}
            {moving === a.id && <SlotPicker doctorId={a.doctorId} action="Pindah ke" onPick={(s) => reschedule(a.id, s)} />}
          </li>
        ))}
      </ul>
    </>
  );
}
