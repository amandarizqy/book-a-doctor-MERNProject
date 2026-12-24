// Jalankan saat server sedang hidup: node scripts/test-auth.js
const BASE = 'http://localhost:5000/api';

async function call(label, path, body, token) {
  const res = await fetch(BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  console.log(label, '->', res.status, data.message || data.status || data.user?.role);
  return data;
}

(async () => {
  const email = `pasien${Date.now()}@example.com`;
  const password = 'rahasia123';
  await call('Health (200)', '/health');
  await call('Register (201)', '/auth/register', { name: 'Tes Pasien', email, password });
  await call('Email ganda (409)', '/auth/register', { name: 'Tes', email, password });
  const { token } = await call('Login (200)', '/auth/login', { email, password });
  await call('Password salah (401)', '/auth/login', { email, password: 'salahsalah' });
  await call('Profil saya (200)', '/auth/me', null, token);
  await call('Admin tanpa kode (403)', '/auth/register', {
    name: 'X', email: 'x' + email, password, role: 'admin',
  });
})().catch((e) => console.error('Gagal:', e.message, '- apakah server sudah jalan?'));
