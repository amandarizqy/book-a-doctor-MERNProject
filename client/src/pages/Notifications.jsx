import { useState } from 'react';
import { api } from '../api.js';
import useLive from '../useLive.js';

export default function Notifications() {
  const [list, setList] = useState([]);
  useLive(() => api('/notifications').then((d) => setList(d.notifications)).catch(() => {}));
  if (!list.length) return null;
  return (
    <details className="notice" aria-live="polite">
      <summary><strong>{list[0].title}</strong>. {list[0].body}</summary>
      {list.slice(1).map((n) => <p key={n.id}><strong>{n.title}</strong>. {n.body}</p>)}
    </details>
  );
}
