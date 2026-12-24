export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <aside className="intro">
        <strong className="brand">Book a Doctor</strong>
        <h1>Tahu kapan harus datang, bukan sekadar antre.</h1>
        <div className="ticket" aria-label="Contoh tiket antrean">
          <span>Contoh nomor antrean</span>
          <b>A-12</b>
          <span>Perkiraan masuk 10.45</span>
        </div>
      </aside>
      <main className="panel">{children}</main>
    </div>
  );
}
