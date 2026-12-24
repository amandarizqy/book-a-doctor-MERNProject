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
      <h2>Practice license (STR and SIP)</h2>
      <p>{until ? `SIP valid until ${new Date(until).toLocaleDateString('en-US', { dateStyle: 'long' })}.` : 'No documents uploaded yet.'}</p>
      {profile?.status === 'approved' && (
        <p className="notice">Uploading new documents deactivates your account until an admin approves it again.</p>
      )}
      <form className="search" onSubmit={submit}>
        <label>STR number<input name="strNumber" required /></label>
        <label>STR file<input name="str" type="file" accept=".pdf,.jpg,.jpeg,.png" required /></label>
        <label>STR valid until (leave empty if lifetime)<input name="strExpiresAt" type="date" min={today()} /></label>
        <label>SIP number<input name="sipNumber" required /></label>
        <label>SIP file<input name="sip" type="file" accept=".pdf,.jpg,.jpeg,.png" required /></label>
        <label>SIP valid until<input name="sipExpiresAt" type="date" min={today()} required /></label>
        <button disabled={busy}>{busy ? 'Sending...' : 'Send documents'}</button>
      </form>
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
