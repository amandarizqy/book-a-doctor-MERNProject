import { useState } from 'react';
import VerifyDoctors from './VerifyDoctors.jsx';
import Monitor from './Monitor.jsx';
import AuditLog from './AuditLog.jsx';

const tabs = { 'Verifikasi dokter': VerifyDoctors, 'Janji temu': Monitor, 'Audit log': AuditLog };

export default function AdminHome() {
  const [tab, setTab] = useState('Verifikasi dokter');
  const View = tabs[tab];
  return (
    <>
      <nav className="tabs">
        {Object.keys(tabs).map((name) => (
          <button key={name} className={tab === name ? 'active' : 'plain'} onClick={() => setTab(name)}>{name}</button>
        ))}
      </nav>
      <View />
    </>
  );
}
