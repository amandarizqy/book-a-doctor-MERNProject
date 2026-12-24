import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { time, today } from '../format.js';

export default function SlotPicker({ doctorId, initialDate, action, onPick }) {
  const [date, setDate] = useState(initialDate || today());
  const [slots, setSlots] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setSlots(null);
    if (!date) return;
    api(`/doctors/${doctorId}/slots?date=${date}`)
      .then((d) => active && setSlots(d.slots))
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [doctorId, date, version]);

  async function pick(slot) {
    setError('');
    setBusy(true);
    try {
      await onPick(slot);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
    setVersion((v) => v + 1);
  }

  return (
    <div className="slots">
      <label>Tanggal
        <input type="date" min={today()} value={date} onChange={(e) => { setError(''); setDate(e.target.value); }} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {date && !slots && !error && <p>Memuat slot...</p>}
      {slots?.length === 0 && <p>Tidak ada slot kosong di tanggal ini. Coba tanggal lain.</p>}
      <div className="row">
        {slots?.map((s) => (
          <button key={s} className="plain" disabled={busy} onClick={() => pick(s)} aria-label={`${action} jam ${time(s)}`}>
            {time(s)}
          </button>
        ))}
      </div>
    </div>
  );
}
