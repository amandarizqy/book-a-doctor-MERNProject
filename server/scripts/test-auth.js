// Run while the server is active: node scripts/test-auth.js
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
  const email = `patient${Date.now()}@example.com`;
  const password = 'secret123';
  await call('Health (200)', '/health');
  await call('Register (201)', '/auth/register', { name: 'Test Patient', email, password });
  await call('Duplicate email (409)', '/auth/register', { name: 'Test', email, password });
  const { token } = await call('Login (200)', '/auth/login', { email, password });
  await call('Incorrect password (401)', '/auth/login', { email, password: 'wrongpassword' });
  await call('My profile (200)', '/auth/me', null, token);
  await call('Admin without code (403)', '/auth/register', {
    name: 'X', email: 'x' + email, password, role: 'admin',
  });
})().catch((e) => console.error('Failed:', e.message, '- is the server running?'));
