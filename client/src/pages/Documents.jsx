import { useState } from 'react';
import { api, API_URL } from '../api.js';
import useLive from '../useLive.js';

export default function Documents({ appointmentId, canUpload }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () =>
    api(`/documents/appointment/${appointmentId}`).then((d) => setList(d.documents)).catch((e) => setError(e.message));
  useLive(load);

  async function run(action) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e.message);
    }
    await load();
    setBusy(false);
  }

  const upload = (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    run(() => api(`/documents/appointment/${appointmentId}`, { body })).then(() => { input.value = ''; });
  };

  const download = (doc) =>
    run(async () => {
      const res = await fetch(`${API_URL}/documents/${doc.id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) throw new Error('Could not download the file');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

  return (
    <div className="slots">
      {canUpload && (
        <label>Add lab results, prescriptions, or photos (PDF/JPG/PNG, max 5 MB)
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={busy} onChange={upload} />
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {list?.length === 0 && <p>No files yet.</p>}
      {list?.map((d) => (
        <div className="row" key={d.id}>
          <span>{d.name}{d.reviewed && ' (reviewed)'}</span>
          <button className="plain" disabled={busy} onClick={() => download(d)}>Download</button>
          {canUpload && !d.reviewed && (
            <button className="plain" disabled={busy}
              onClick={() => run(() => api(`/documents/${d.id}`, { method: 'DELETE' }))}>Delete</button>
          )}
        </div>
      ))}
    </div>
  );
}
