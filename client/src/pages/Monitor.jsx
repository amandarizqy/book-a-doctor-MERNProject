import { useState } from 'react';
import { api } from '../api.js';
import { dateTime, statusText } from '../format.js';
import useLive from '../useLive.js';

export default function Monitor() {
  const [query, setQuery] = useState({ date: '', doctor: '', status: '' });
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');

  const load = (q = query) =>
    api(`/admin/appointments?${new URLSearchParams(q)}`).then((d) => setList(d.appointments)).catch((e) => setError(e.message));
  useLive(load);

  const filter = (name, value) => {
    const next = { ...query, [name]: value };
    setQuery(next);
    load(next);
  };

  async function override(e) {
    e.preventDefault();
    setError('');
    try {
      await api(`/admin/appointments/${edit.id}`, { method: 'PATCH', body: edit });
      setEdit(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h2>Pantau janji temu</h2>
      <div className="row">
        <label>Tanggal<input type="date" value={query.date} onChange={(e) => filter('date', e.target.value)} /></label>
        <label>Nama dokter<input value={query.doctor} onChange={(e) => filter('doctor', e.target.value)} /></label>
        <label>Status
          <select value={query.status} onChange={(e) => filter('status', e.target.value)}>
            <option value="">Semua</option>
            {Object.entries(statusText).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {list?.length === 0 && <p>Tidak ada janji yang cocok.</p>}
      <ul>
        {list?.map((a) => (
          <li key={a.id}>
            <div>
              <strong>{a.patientName} dengan {a.doctorName}</strong>
              <span>{dateTime(a.slotStart)}</span>
              <span>{statusText[a.status]}</span>
            </div>
            <button className="plain" onClick={() => setEdit(edit?.id === a.id ? null : { id: a.id, status: 'cancelled', reason: '' })}>
              {edit?.id === a.id ? 'Tutup' : 'Ubah status'}
            </button>
            {edit?.id === a.id && (
              <form className="slots" onSubmit={override}>
                <label>Status baru
                  <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                    {['booked', 'completed', 'cancelled'].map((v) => <option key={v} value={v}>{statusText[v]}</option>)}
                  </select>
                </label>
                <label>Alasan<input required value={edit.reason} onChange={(e) => setEdit({ ...edit, reason: e.target.value })} /></label>
                <button>Simpan perubahan</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
