import { useCallback, useEffect, useState } from 'react';
import { api, download } from '../api.js';

export default function VerifyDoctors() {
  const [doctors, setDoctors] = useState(null);
  const [reasons, setReasons] = useState({});
  const [error, setError] = useState('');
  const load = useCallback(
    () => api('/admin/doctors').then((d) => setDoctors(d.doctors)).catch((e) => setError(e.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  async function decide(id, status) {
    setError('');
    try {
      await api(`/admin/doctors/${id}`, { method: 'PATCH', body: { status, reason: reasons[id] } });
    } catch (e) {
      setError(e.message);
    }
    await load();
  }

  return (
    <>
      <h2>Verify doctors</h2>
      <p className="notice">Open the STR and SIP, then check their numbers and expiry dates before approving.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {doctors?.length === 0 && <p>No applications are waiting.</p>}
      <ul>
        {doctors?.map((d) => (
          <li key={d.id}>
            <div>
              <strong>{d.name}</strong>
              <span>{d.specialty}{d.clinic && `, ${d.clinic}`}</span>
              <span>{d.email}</span>
              {['str', 'sip'].map((t) => (
                <span key={t}>
                  {t.toUpperCase()}: {d[t] ? `${d[t].number}${d[t].expiresAt ? `, valid until ${d[t].expiresAt.slice(0, 10)}` : ''}` : 'not uploaded'}
                </span>
              ))}
            </div>
            <div className="row">
              {['str', 'sip'].filter((t) => d[t]).map((t) => (
                <button key={t} className="plain"
                  onClick={() => download(`/license/${d.id}/${t}`).catch((e) => setError(e.message))}>
                  Download {t.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="row">
              <button onClick={() => decide(d.id, 'approved')}>Approve</button>
              <input placeholder="Rejection reason" aria-label={`Reason for rejecting ${d.name}`}
                value={reasons[d.id] || ''} onChange={(e) => setReasons({ ...reasons, [d.id]: e.target.value })} />
              <button className="plain" onClick={() => decide(d.id, 'rejected')}>Reject</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
