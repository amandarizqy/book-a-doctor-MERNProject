import { useState } from 'react';
import { api } from '../api.js';
import { today } from '../format.js';

export default function LicenseForm({ profile, onSent }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      setMessage((await api('/license', { body: new FormData(form) })).message);
      form.reset();
      onSent();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const until = profile?.sip?.expiresAt;
  return (
    <>
      <h2>Izin praktik (STR dan SIP)</h2>
      <p>{until ? `SIP berlaku sampai ${new Date(until).toLocaleDateString('id-ID', { dateStyle: 'long' })}.` : 'Dokumen belum diunggah.'}</p>
      {profile?.status === 'approved' && (
        <p className="notice">Mengunggah dokumen baru akan menonaktifkan akunmu sampai disetujui admin lagi.</p>
      )}
      <form className="search" onSubmit={submit}>
        <label>Nomor STR<input name="strNumber" required /></label>
        <label>File STR<input name="str" type="file" accept=".pdf,.jpg,.jpeg,.png" required /></label>
        <label>STR berlaku sampai (kosongkan jika seumur hidup)<input name="strExpiresAt" type="date" min={today()} /></label>
        <label>Nomor SIP<input name="sipNumber" required /></label>
        <label>File SIP<input name="sip" type="file" accept=".pdf,.jpg,.jpeg,.png" required /></label>
        <label>SIP berlaku sampai<input name="sipExpiresAt" type="date" min={today()} required /></label>
        <button disabled={busy}>{busy ? 'Mengirim...' : 'Kirim dokumen'}</button>
      </form>
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
