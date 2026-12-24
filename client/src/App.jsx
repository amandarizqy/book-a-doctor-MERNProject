import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AuthLayout from './pages/AuthLayout.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => !!localStorage.getItem('token'));
  const [error, setError] = useState('');

  // Pulihkan sesi setelah halaman di-refresh
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    api('/auth/me', { token })
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err.status === 401 || err.status === 404) localStorage.removeItem('token');
        else setError(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const signIn = ({ token, user }) => {
    localStorage.setItem('token', token);
    setUser(user);
  };
  const signOut = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (loading) return <p className="status">Memuat...</p>;
  if (error) return <p className="status">{error} Muat ulang halaman untuk mencoba lagi.</p>;

  const guest = (page) => (user ? <Navigate to="/" replace /> : <AuthLayout>{page}</AuthLayout>);

  return (
    <Routes>
      <Route path="/login" element={guest(<Login onSignIn={signIn} />)} />
      <Route path="/register" element={guest(<Register onSignIn={signIn} />)} />
      <Route
        path="/"
        element={user ? <Dashboard user={user} onSignOut={signOut} /> : <Navigate to="/login" replace />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
