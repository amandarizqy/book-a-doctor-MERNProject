import { useState } from 'react';
import VerifyDoctors from './VerifyDoctors.jsx';
import Monitor from './Monitor.jsx';
import AuditLog from './AuditLog.jsx';

const tabs = { 'Verify doctors': VerifyDoctors, 'Appointments': Monitor, 'Audit log': AuditLog };

export default function AdminHome() {
  const [tab, setTab] = useState('Verify doctors');
  const View = tabs[tab];
  return (
    <>
      <nav className="patient-nav" aria-label="Admin menu">
        {Object.keys(tabs).map((name) => (
          <button key={name} className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>{name}</button>
        ))}
      </nav>
      <section className="cards"><View /></section>
    </>
  );
}
