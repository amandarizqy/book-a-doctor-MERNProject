export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <aside className="intro">
        <strong className="brand">Book a Doctor</strong>
        <h1>Know when to arrive, not just that you are in line.</h1>
        <div className="ticket" aria-label="Sample queue ticket">
          <span>Sample queue number</span>
          <b>A-12</b>
          <span>Estimated entry 10:45</span>
        </div>
      </aside>
      <main className="panel">{children}</main>
    </div>
  );
}
