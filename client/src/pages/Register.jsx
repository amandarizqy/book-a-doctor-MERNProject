import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

const roles = [['patient', 'Patient'], ['doctor', 'Doctor'], ['admin', 'Admin']];
const empty = { name: '', email: '', password: '', specialty: '', clinic: '', fee: '', inviteCode: '' };

export default function Register({ onSignIn }) {
  const [role, setRole] = useState('patient');
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { name, email, password, specialty, clinic, fee, inviteCode } = form;
    const body = { name, email, password, role };
    if (role === 'doctor') Object.assign(body, { specialty, clinic, fee: fee || undefined });
    if (role === 'admin') body.inviteCode = inviteCode;
    try {
      onSignIn(await api('/auth/register', { body }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const field = (name, label, props = {}) => (
    <label>{label}
      <input name={name} value={form[name]} onChange={change} required {...props} />
    </label>
  );

  return (
    <form onSubmit={submit}>
      <h2>Create account</h2>
      <fieldset>
        <legend>Sign up as</legend>
        {roles.map(([value, text]) => (
          <label key={value} className={role === value ? 'role active' : 'role'}>
            <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
            {text}
          </label>
        ))}
      </fieldset>
      {field('name', 'Full name', { autoComplete: 'name' })}
      {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
      {field('password', 'Password (at least 8 characters)', { type: 'password', minLength: 8, autoComplete: 'new-password' })}
      {role === 'doctor' && (
        <>
          {field('specialty', 'Specialty')}
          {field('clinic', 'Clinic (optional)', { required: false })}
          {field('fee', 'Consultation fee (optional)', { required: false, type: 'number', min: 0 })}
        </>
      )}
      {role === 'admin' && field('inviteCode', 'Invite code', { type: 'password' })}
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait...' : 'Sign up'}</button>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </form>
  );
}
