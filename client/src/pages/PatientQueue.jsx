import { useState } from 'react';
import { api } from '../api.js';
import { time } from '../format.js';
import useLive from '../useLive.js';

export default function PatientQueue() {
  const [queue, setQueue] = useState([]);
  useLive(() => api('/queue/mine').then((d) => setQueue(d.queue)).catch(() => {}));
  return queue.map((q) => (
    <section className="ticket" key={q.id}>
      <span>Nomor antreanmu</span>
      <b>{q.number}</b>
      {q.status === 'in_progress' ? <span>Sekarang giliranmu</span> : (
        <>
          <span>Sedang dilayani: {q.current ?? 'belum mulai'}</span>
          <span>{q.ahead} pasien di depanmu</span>
          <span>Perkiraan masuk {time(q.eta)} WIB</span>
        </>
      )}
    </section>
  ));
}
