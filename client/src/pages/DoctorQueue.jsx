import { useState } from 'react';
import { api } from '../api.js';
import { statusText, time } from '../format.js';
import useLive from '../useLive.js';
import Documents from './Documents.jsx';

export default function DoctorQueue() {
  const [queue, setQueue] = useState(null);
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api('/queue/today').then((d) => setQueue(d.queue)).catch((e) => setError(e.message));
  useLive(load);

  async function act(path) {
    setError('');
    setBusy(true);
    try {
      await api(`/queue/${path}`, { method: 'POST' });
    } catch (e) {
      setError(e.message);
    }
    await load();
    setBusy(false);
  }

  const current = queue?.find((q) => q.status === 'in_progress');
  return (
    <>
      <h2>Antrean hari ini</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {current
        ? <button disabled={busy} onClick={() => act(`${current.id}/finish`)}>Selesai periksa {current.patientName}</button>
        : <button disabled={busy || !queue?.some((q) => q.eta)} onClick={() => act('next')}>Panggil pasien berikutnya</button>}
      {queue?.length === 0 && <p>Tidak ada pasien hari ini.</p>}
      <ul>
        {queue?.map((q) => (
          <li key={q.id}>
            <div>
              <strong>{q.number}. {q.patientName}</strong>
              <span>Jadwal {time(q.slotStart)}{q.eta && `, perkiraan ${time(q.eta)}`}</span>
              <span>{statusText[q.status]}</span>
            </div>
            <div className="row">
              <button className="plain" onClick={() => setOpen(open === q.id ? '' : q.id)}>
                {open === q.id ? 'Tutup file' : 'Lihat file'}
              </button>
              {q.eta && <button className="plain" disabled={busy} onClick={() => act(`${q.id}/cancel`)}>Batalkan janji</button>}
            </div>
            {open === q.id && <Documents appointmentId={q.id} />}
          </li>
        ))}
      </ul>
    </>
  );
}
