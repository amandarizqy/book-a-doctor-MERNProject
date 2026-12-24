import { useEffect, useState } from 'react';
import { api } from '../api.js';
import SlotPicker from './SlotPicker.jsx';

export default function VisitRecord({ appointmentId, doctorId }) {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/records/${appointmentId}`)
      .then(({ record }) => {
        setForm({ summary: record?.summary || '', prescription: record?.prescription || '' });
        setSaved(!!record);
      })
      .catch((e) => setError(e.message));
  }, [appointmentId]);

  if (!form) return <p className="slots">{error || 'Loading...'}</p>;

  async function save(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      setMessage((await api(`/records/${appointmentId}`, { method: 'PUT', body: form })).message);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }
  const area = (name, label, required) => (
    <label>{label}
      <textarea required={required} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
    </label>
  );

  return (
    <div className="slots">
      <form onSubmit={save}>
        {area('summary', 'Visit summary', true)}
        {area('prescription', 'Prescription and advice')}
        <button>Save record</button>
      </form>
      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {saved && (
        <>
          <strong>Book a follow-up (choose a time)</strong>
          <SlotPicker doctorId={doctorId} action="Follow-up at" onPick={async (slotStart) => {
            setMessage((await api(`/records/${appointmentId}/follow-up`, { body: { slotStart } })).message);
          }} />
        </>
      )}
    </div>
  );
}
