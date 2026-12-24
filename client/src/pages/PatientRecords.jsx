import { useState } from 'react';
import { api, saveFile } from '../api.js';
import { dateTime } from '../format.js';
import useLive from '../useLive.js';

export default function PatientRecords() {
  const [records, setRecords] = useState([]);
  useLive(() => api('/records/mine').then((d) => setRecords(d.records)).catch(() => {}));

  const save = (r) => {
    const text = [
      'Book a Doctor - Catatan Kunjungan', `Tanggal: ${dateTime(r.date)}`, `Dokter: ${r.doctorName} (${r.specialty})`,
      '', 'Ringkasan:', r.summary, '', 'Resep dan anjuran:', r.prescription || '-',
      r.followUpDate ? `\nKontrol ulang: ${dateTime(r.followUpDate)}` : '',
    ].join('\n');
    saveFile(new Blob([text], { type: 'text/plain' }), `kunjungan-${r.date.slice(0, 10)}.txt`);
  };

  return (
    <>
      <h2>Catatan kunjungan</h2>
      {records.length === 0 && <p>Belum ada catatan dari dokter.</p>}
      <ul>
        {records.map((r) => (
          <li key={r.id}>
            <div>
              <strong>{r.doctorName}</strong>
              <span>{dateTime(r.date)}</span>
              <span className="pre">{r.summary}</span>
              {r.prescription && <span className="pre">Resep: {r.prescription}</span>}
            </div>
            <button className="plain" onClick={() => save(r)}>Unduh</button>
          </li>
        ))}
      </ul>
    </>
  );
}
