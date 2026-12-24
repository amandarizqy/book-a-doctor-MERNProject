// Run while the server is active. This creates test data; do not use it on production data.
require('dotenv').config();
const BASE = 'http://localhost:5000/api';
let failed = 0;

async function call(label, expected, method, path, token, body) {
  const form = body instanceof FormData;
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(!form && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: form ? body : body && JSON.stringify(body),
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : {};
  if (res.status !== expected) failed += 1;
  console.log(res.status === expected ? 'OK   ' : 'FAILED', label, res.status, data.message || '');
  return data;
}
const file = (content, name) => {
  const f = new FormData();
  f.append('file', new Blob([content]), name);
  return f;
};

(async () => {
  const id = Date.now();
  const register = async (role, tag, extra) =>
    (await call(`Register ${tag}`, 201, 'POST', '/auth/register', null, {
      name: `Test ${tag}`, email: `${tag}${id}@example.com`, password: 'secret123', role, ...extra,
    })).token;
  const admin = await register('admin', 'admin', { inviteCode: process.env.ADMIN_INVITE_CODE });
  const doctor = await register('doctor', 'doctor', { specialty: `Dental${id}` });
  const patient = await register('patient', 'patient');
  const other = await register('patient', 'other');

  const list = await call('Applications', 200, 'GET', '/admin/doctors', admin);
  const doctorId = list.doctors.find((d) => d.specialty === `Dental${id}`).id;
  await call('Approve', 200, 'PATCH', `/admin/doctors/${doctorId}`, admin, { status: 'approved' });
  await call('Schedule', 200, 'PUT', '/doctors/me/schedule', doctor,
    { days: [0, 1, 2, 3, 4, 5, 6], startTime: '00:00', endTime: '23:55', slotMinutes: 5 });

  const date = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); // WIB date
  const { slots } = await call('Today slots', 200, 'GET', `/doctors/${doctorId}/slots?date=${date}`, patient);
  if (slots.length < 2) return console.log('The day is nearly over. Run the test again tomorrow.');
  const book = async (token, slotStart) =>
    (await call('Booking', 201, 'POST', '/appointments', token, { doctorId, slotStart })).appointment._id;
  const first = await book(patient, slots[0]);
  const second = await book(other, slots[1]);

  const up = `/documents/appointment/${first}`;
  await call('Fake file rejected', 400, 'POST', up, patient, file('hello', 'a.pdf'));
  const { document } = await call('Upload PDF', 201, 'POST', up, patient, file('%PDF-1.4 tes', 'lab.pdf'));
  await call('Another patient cannot open it', 404, 'GET', `/documents/${document.id}`, other);
  await call('Doctor opens file', 200, 'GET', `/documents/${document.id}`, doctor);
  await call('Reviewed file cannot be deleted', 409, 'DELETE', `/documents/${document.id}`, patient);

  const { queue } = await call('Queue position', 200, 'GET', '/queue/mine', other);
  if (queue[0]?.ahead !== 1) failed += 1;
  await call('Call patient', 200, 'POST', '/queue/next', doctor);
  await call('Cannot call twice', 409, 'POST', '/queue/next', doctor);
  await call('Complete', 200, 'POST', `/queue/${first}/finish`, doctor);
  await call('Doctor cancels', 200, 'POST', `/queue/${second}/cancel`, doctor);
  const { notifications } = await call('Notifications', 200, 'GET', '/notifications', other);
  if (!notifications.some((n) => n.title.includes('cancelled by doctor'))) failed += 1;
  console.log(failed ? `${failed} test(s) failed` : 'All tests passed');
})().catch((e) => console.error('Failed:', e.message));
