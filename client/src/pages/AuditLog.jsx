import { useState } from 'react';
import { api } from '../api.js';
import { dateTime } from '../format.js';
import useLive from '../useLive.js';

export default function AuditLog() {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState('');
  useLive(() => api('/admin/audit').then((d) => setLogs(d.logs)).catch((e) => setError(e.message)));
  return (
    <>
      <h2>Audit log (100 terbaru)</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {logs?.length === 0 && <p>Belum ada catatan.</p>}
      <ul>
        {logs?.map((l) => (
          <li key={l.id}>
            <div>
              <strong>{l.action.replaceAll('_', ' ')}</strong>
              <span>{dateTime(l.at)} oleh {l.actor} ({l.role})</span>
              <span>ID data: {l.target}</span>
              {l.reason && <span>Alasan: {l.reason}</span>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
