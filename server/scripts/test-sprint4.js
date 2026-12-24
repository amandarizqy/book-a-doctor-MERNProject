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
const check = (label, ok) => {
  if (!ok) failed += 1;
  console.log(ok ? 'OK   ' : 'FAILED', label);
};
const day = (n) => new Date(Date.now() + n * 864e5 + 7 * 36e5).toISOString().slice(0, 10);

(async () => { 
  const id = Date.now();
  const register = async (role, tag, extra) =>
    (await call(`Register ${tag}`, 201, 'POST', '/auth/register', null, {
      name: `Test ${tag} ${id}`, email: `${tag}${id}@example.com`, password: 'secret123', role, ...extra,
    })).token;
  const admin = await register('admin', 'admin', { inviteCode: process.env.ADMIN_INVITE_CODE });
  const doctor = await register('doctor', 'doctor', { specialty: `Eye${id}` });
  const patient = await register('patient', 'patient');
  const other = await register('patient', 'other');

  const license = (sipDate) => {
    const f = new FormData();
    f.append('str', new Blob(['%PDF-1.4 str']), 'str.pdf');
    f.append('sip', new Blob(['%PDF-1.4 sip']), 'sip.pdf');
    f.append('strNumber', 'STR-1');
    f.append('sipNumber', 'SIP-1');
    f.append('sipExpiresAt', sipDate);
    return f;
  };
  await call('Expired SIP rejected', 400, 'POST', '/license', doctor, license(day(-2)));
  await call('Upload STR/SIP', 200, 'POST', '/license', doctor, license(day(10)));
  const pending = await call('Applications', 200, 'GET', '/admin/doctors', admin);
  const doctorId = pending.doctors.find((d) => d.specialty === `Eye${id}`).id;
  await call('Admin opens SIP', 200, 'GET', `/license/${doctorId}/sip`, admin);
  await call('Patient cannot open SIP', 403, 'GET', `/license/${doctorId}/sip`, patient);
  await call('Approve', 200, 'PATCH', `/admin/doctors/${doctorId}`, admin, { status: 'approved' });
  await call('Schedule', 200, 'PUT', '/doctors/me/schedule', doctor,
    { days: [0, 1, 2, 3, 4, 5, 6], startTime: '00:00', endTime: '23:55', slotMinutes: 5 });

  const { slots } = await call('Slot', 200, 'GET', `/doctors/${doctorId}/slots?date=${day(0)}`, patient);
  if (!slots.length) return console.log('The day is nearly over. Run the test again tomorrow.');
  const { appointment } = await call('Booking', 201, 'POST', '/appointments', patient, { doctorId, slotStart: slots[0] });
  const visit = appointment._id;
  await call('Call', 200, 'POST', '/queue/next', doctor);
  await call('Complete', 200, 'POST', `/queue/${visit}/finish`, doctor);
  await call('Save record', 200, 'PUT', `/records/${visit}`, doctor, { summary: 'Dry eyes', prescription: 'Eye drops' });
  const later = await call('Follow-up slot', 200, 'GET', `/doctors/${doctorId}/slots?date=${day(7)}`, patient);
  await call('Follow-up', 201, 'POST', `/records/${visit}/follow-up`, doctor, { slotStart: later.slots[0] });
  await call('Duplicate follow-up rejected', 409, 'POST', `/records/${visit}/follow-up`, doctor, { slotStart: later.slots[1] });
  const mine = await call('Patient records', 200, 'GET', '/records/mine', patient);
  const others = await call('Other patient records', 200, 'GET', '/records/mine', other);
  check('Can only view own records', mine.records.length === 1 && others.records.length === 0);

  const found = await call('Admin filter', 200, 'GET', `/admin/appointments?doctor=${id}&status=completed`, admin);
  check('Filter returns 1 appointment', found.appointments.length === 1);
  await call('Override without reason', 400, 'PATCH', `/admin/appointments/${visit}`, admin, { status: 'cancelled' });
  await call('Override', 200, 'PATCH', `/admin/appointments/${visit}`, admin, { status: 'cancelled', reason: 'Incorrect entry' });
  const { logs } = await call('Audit log', 200, 'GET', '/admin/audit', admin);
  check('Override is logged', logs.some((l) => l.action === 'override_completed_to_cancelled' && l.reason === 'Incorrect entry'));
  await call('Audit restricted to admin', 403, 'GET', '/admin/audit', doctor);
  const notes = await call('Doctor notifications', 200, 'GET', '/notifications', doctor);
  console.log('Info: SIP reminders are sent when the server starts and every hour;', notes.notifications.length, 'notifications currently');
  console.log(failed ? `${failed} test(s) failed` : 'All tests passed');
})().catch((e) => console.error('Failed:', e.message));
