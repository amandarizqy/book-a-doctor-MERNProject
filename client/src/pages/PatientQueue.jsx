import { useState } from 'react';
import { api } from '../api.js';
import { time } from '../format.js';
import useLive from '../useLive.js';

export default function PatientQueue() {
  const [queue, setQueue] = useState([]);
  useLive(() => api('/queue/mine').then((d) => setQueue(d.queue)).catch(() => {}));
  return queue.map((q) => (
    <section className="ticket" key={q.id}>
      <span>Your queue number</span>
      <b>{q.number}</b>
      {q.status === 'in_progress' ? <span>It's your turn</span> : (
        <>
          <span>Now serving: {q.current ?? 'not started'}</span>
          <span>Patients ahead of you: {q.ahead}</span>
          <span>Estimated entry {time(q.eta)} WIB</span>
        </>
      )}
    </section>
  ));
}
