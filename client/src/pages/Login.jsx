import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Login({ onSignIn }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      onSignIn(await api('/auth/login', { body: form }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>Log in</h2>
      <label>Email
        <input name="email" type="email" value={form.email} onChange={change} required autoComplete="email" />
      </label>
      <label>Password
        <input name="password" type="password" value={form.password} onChange={change} required autoComplete="current-password" />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait...' : 'Log in'}</button>
      <p>Don't have an account? <Link to="/register">Sign up</Link></p>
    </form>
  );
}
