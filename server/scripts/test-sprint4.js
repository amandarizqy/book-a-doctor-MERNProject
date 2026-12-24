// Jalankan saat server hidup. Membuat data tes, jangan dipakai di data asli.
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
  console.log(res.status === expected ? 'OK   ' : 'GAGAL', label, res.status, data.message || '');
  return data;
}
const check = (label, ok) => {
  if (!ok) failed += 1;
  console.log(ok ? 'OK   ' : 'GAGAL', label);
};
const day = (n) => new Date(Date.now() + n * 864e5 + 7 * 36e5).toISOString().slice(0, 10);

(async () => {
  const id = Date.now();
  const register = async (role, tag, extra) =>
    (await call(`Daftar ${tag}`, 201, 'POST', '/auth/register', null, {
      name: `Tes ${tag} ${id}`, email: `${tag}${id}@example.com`, password: 'rahasia123', role, ...extra,
    })).token;
  const admin = await register('admin', 'admin', { inviteCode: process.env.ADMIN_INVITE_CODE });
  const doctor = await register('doctor', 'dokter', { specialty: `Mata${id}` });
  const patient = await register('patient', 'pasien');
  const other = await register('patient', 'lain');

  const license = (sipDate) => {
    const f = new FormData();
    f.append('str', new Blob(['%PDF-1.4 str']), 'str.pdf');
    f.append('sip', new Blob(['%PDF-1.4 sip']), 'sip.pdf');
    f.append('strNumber', 'STR-1');
    f.append('sipNumber', 'SIP-1');
    f.append('sipExpiresAt', sipDate);
    return f;
  };
  await call('SIP kedaluwarsa ditolak', 400, 'POST', '/license', doctor, license(day(-2)));
  await call('Upload STR/SIP', 200, 'POST', '/license', doctor, license(day(10)));
  const pending = await call('Pengajuan', 200, 'GET', '/admin/doctors', admin);
  const doctorId = pending.doctors.find((d) => d.specialty === `Mata${id}`).id;
  await call('Admin buka SIP', 200, 'GET', `/license/${doctorId}/sip`, admin);
  await call('Pasien tidak bisa buka SIP', 403, 'GET', `/license/${doctorId}/sip`, patient);
  await call('Setujui', 200, 'PATCH', `/admin/doctors/${doctorId}`, admin, { status: 'approved' });
  await call('Jadwal', 200, 'PUT', '/doctors/me/schedule', doctor,
    { days: [0, 1, 2, 3, 4, 5, 6], startTime: '00:00', endTime: '23:55', slotMinutes: 5 });

  const { slots } = await call('Slot', 200, 'GET', `/doctors/${doctorId}/slots?date=${day(0)}`, patient);
  if (!slots.length) return console.log('Hari hampir habis, jalankan lagi besok.');
  const { appointment } = await call('Booking', 201, 'POST', '/appointments', patient, { doctorId, slotStart: slots[0] });
  const visit = appointment._id;
  await call('Panggil', 200, 'POST', '/queue/next', doctor);
  await call('Selesai', 200, 'POST', `/queue/${visit}/finish`, doctor);
  await call('Simpan catatan', 200, 'PUT', `/records/${visit}`, doctor, { summary: 'Mata kering', prescription: 'Tetes mata' });
  const later = await call('Slot kontrol', 200, 'GET', `/doctors/${doctorId}/slots?date=${day(7)}`, patient);
  await call('Kontrol ulang', 201, 'POST', `/records/${visit}/follow-up`, doctor, { slotStart: later.slots[0] });
  await call('Kontrol ganda ditolak', 409, 'POST', `/records/${visit}/follow-up`, doctor, { slotStart: later.slots[1] });
  const mine = await call('Catatan pasien', 200, 'GET', '/records/mine', patient);
  const others = await call('Catatan pasien lain', 200, 'GET', '/records/mine', other);
  check('Hanya melihat catatan sendiri', mine.records.length === 1 && others.records.length === 0);

  const found = await call('Filter admin', 200, 'GET', `/admin/appointments?doctor=${id}&status=completed`, admin);
  check('Filter mengembalikan 1 janji', found.appointments.length === 1);
  await call('Override tanpa alasan', 400, 'PATCH', `/admin/appointments/${visit}`, admin, { status: 'cancelled' });
  await call('Override', 200, 'PATCH', `/admin/appointments/${visit}`, admin, { status: 'cancelled', reason: 'Salah input' });
  const { logs } = await call('Audit log', 200, 'GET', '/admin/audit', admin);
  check('Override tercatat', logs.some((l) => l.action === 'override_completed_to_cancelled' && l.reason === 'Salah input'));
  await call('Audit hanya admin', 403, 'GET', '/admin/audit', doctor);
  const notes = await call('Notifikasi dokter', 200, 'GET', '/notifications', doctor);
  console.log('Info: pengingat SIP dikirim saat server menyala dan tiap 1 jam,', notes.notifications.length, 'notifikasi saat ini');
  console.log(failed ? `${failed} tes gagal` : 'Semua tes lolos');
})().catch((e) => console.error('Gagal:', e.message));
