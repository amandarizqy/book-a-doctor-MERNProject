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
      <h2>Today's queue</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {current
        ? <button disabled={busy} onClick={() => act(`${current.id}/finish`)}>Finish consultation: {current.patientName}</button>
        : <button disabled={busy || !queue?.some((q) => q.eta)} onClick={() => act('next')}>Call next patient</button>}
      {queue?.length === 0 && <p>No patients today.</p>}
      <ul>
        {queue?.map((q) => (
          <li key={q.id}>
            <div>
              <strong>{q.number}. {q.patientName}</strong>
              <span>Scheduled {time(q.slotStart)}{q.eta && `, estimated ${time(q.eta)}`}</span>
              <span>{statusText[q.status]}</span>
            </div>
            <div className="row">
              <button className="plain" onClick={() => setOpen(open === q.id ? '' : q.id)}>
                {open === q.id ? 'Close files' : 'View files'}
              </button>
              {q.eta && <button className="plain danger" disabled={busy} onClick={() => act(`${q.id}/cancel`)}>Cancel appointment</button>}
            </div>
            {open === q.id && <Documents appointmentId={q.id} />}
          </li>
        ))}
      </ul>
    </>
  );
}
