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
const file = (content, name) => {
  const f = new FormData();
  f.append('file', new Blob([content]), name);
  return f;
};

(async () => {
  const id = Date.now();
  const register = async (role, tag, extra) =>
    (await call(`Daftar ${tag}`, 201, 'POST', '/auth/register', null, {
      name: `Tes ${tag}`, email: `${tag}${id}@example.com`, password: 'rahasia123', role, ...extra,
    })).token;
  const admin = await register('admin', 'admin', { inviteCode: process.env.ADMIN_INVITE_CODE });
  const doctor = await register('doctor', 'dokter', { specialty: `Gigi${id}` });
  const patient = await register('patient', 'pasien');
  const other = await register('patient', 'lain');

  const list = await call('Pengajuan', 200, 'GET', '/admin/doctors', admin);
  const doctorId = list.doctors.find((d) => d.specialty === `Gigi${id}`).id;
  await call('Setujui', 200, 'PATCH', `/admin/doctors/${doctorId}`, admin, { status: 'approved' });
  await call('Jadwal', 200, 'PUT', '/doctors/me/schedule', doctor,
    { days: [0, 1, 2, 3, 4, 5, 6], startTime: '00:00', endTime: '23:55', slotMinutes: 5 });

  const date = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); // tanggal WIB
  const { slots } = await call('Slot hari ini', 200, 'GET', `/doctors/${doctorId}/slots?date=${date}`, patient);
  if (slots.length < 2) return console.log('Hari hampir habis, jalankan lagi besok.');
  const book = async (token, slotStart) =>
    (await call('Booking', 201, 'POST', '/appointments', token, { doctorId, slotStart })).appointment._id;
  const first = await book(patient, slots[0]);
  const second = await book(other, slots[1]);

  const up = `/documents/appointment/${first}`;
  await call('File palsu ditolak', 400, 'POST', up, patient, file('halo', 'a.pdf'));
  const { document } = await call('Upload PDF', 201, 'POST', up, patient, file('%PDF-1.4 tes', 'lab.pdf'));
  await call('Pasien lain tidak bisa buka', 404, 'GET', `/documents/${document.id}`, other);
  await call('Dokter membuka file', 200, 'GET', `/documents/${document.id}`, doctor);
  await call('File diperiksa tidak bisa dihapus', 409, 'DELETE', `/documents/${document.id}`, patient);

  const { queue } = await call('Posisi antrean', 200, 'GET', '/queue/mine', other);
  if (queue[0]?.ahead !== 1) failed += 1;
  await call('Panggil pasien', 200, 'POST', '/queue/next', doctor);
  await call('Tidak boleh panggil dua', 409, 'POST', '/queue/next', doctor);
  await call('Selesai', 200, 'POST', `/queue/${first}/finish`, doctor);
  await call('Dokter batalkan', 200, 'POST', `/queue/${second}/cancel`, doctor);
  const { notifications } = await call('Notifikasi', 200, 'GET', '/notifications', other);
  if (!notifications.some((n) => n.title.includes('dibatalkan dokter'))) failed += 1;
  console.log(failed ? `${failed} tes gagal` : 'Semua tes lolos');
})().catch((e) => console.error('Gagal:', e.message));
