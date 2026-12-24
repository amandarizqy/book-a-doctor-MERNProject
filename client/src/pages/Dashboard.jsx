const views = {
  patient: { title: 'Pasien', items: ['Cari dokter', 'Janji temu saya', 'Dokumen saya'] },
  doctor: { title: 'Dokter', items: ['Upload STR/SIP', 'Jadwal praktik', 'Antrean hari ini'] },
  admin: { title: 'Admin', items: ['Verifikasi dokter', 'Pantau janji temu', 'Audit log'] },
};

export default function Dashboard({ user, onSignOut }) {
  const view = views[user.role];
  return (
    <div className="dash">
      <header>
        <strong className="brand">Book a Doctor</strong>
        <button onClick={onSignOut}>Keluar</button>
      </header>
      <main>
        <h1>Halo, {user.name}</h1>
        <p>Kamu masuk sebagai {view.title.toLowerCase()} ({user.email}).</p>
        <h2>Fitur yang akan datang</h2>
        <ul>
          {view.items.map((item) => <li key={item}>{item}<span>Belum tersedia</span></li>)}
        </ul>
      </main>
    </div>
  );
}
