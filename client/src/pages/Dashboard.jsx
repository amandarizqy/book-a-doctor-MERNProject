import PatientHome from './PatientHome.jsx';
import DoctorHome from './DoctorHome.jsx';
import AdminHome from './AdminHome.jsx';
import Notifications from './Notifications.jsx';

const views = { patient: PatientHome, doctor: DoctorHome, admin: AdminHome };

export default function Dashboard({ user, onSignOut }) {
  const Home = views[user.role];
  return (
    <div className="dash">
      <header>
        <strong className="brand">Book a Doctor</strong>
        <button onClick={onSignOut}>Log out</button>
      </header>
      <main>
        <h1>Hello, {user.name}</h1>
        {user.role !== 'admin' && <Notifications />}
        <Home />
      </main>
    </div>
  );
}
