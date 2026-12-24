import { useState } from 'react';
import { api, saveFile } from '../api.js';
import { dateTime } from '../format.js';
import useLive from '../useLive.js';

export default function PatientRecords() {
  const [records, setRecords] = useState([]);
  useLive(() => api('/records/mine').then((d) => setRecords(d.records)).catch(() => {}));

  const save = (r) => {
    const text = [
      'Book a Doctor - Visit Record', `Date: ${dateTime(r.date)}`, `Doctor: ${r.doctorName} (${r.specialty})`,
      '', 'Summary:', r.summary, '', 'Prescription and advice:', r.prescription || '-',
      r.followUpDate ? `\nFollow-up: ${dateTime(r.followUpDate)}` : '',
    ].join('\n');
    saveFile(new Blob([text], { type: 'text/plain' }), `visit-${r.date.slice(0, 10)}.txt`);
  };

  return (
    <>
      <h2>Visit records</h2>
      {records.length === 0 && <p>No records from your doctor yet.</p>}
      <ul>
        {records.map((r) => (
          <li key={r.id}>
            <div>
              <strong>{r.doctorName}</strong>
              <span>{dateTime(r.date)}</span>
              <span className="pre">{r.summary}</span>
              {r.prescription && <span className="pre">Prescription: {r.prescription}</span>}
            </div>
            <button className="plain" onClick={() => save(r)}>Download</button>
          </li>
        ))}
      </ul>
    </>
  );
}
