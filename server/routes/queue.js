const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const { Appointment, DoctorProfile } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { buildQueue, sendAlerts, todayRange } = require('../utils/queue');
const { notify, format } = require('../utils/notify');
const live = require('../utils/live');
const audit = require('../utils/audit');
const { notExpired } = require('../utils/license');

router.use(protect);

const changed = async (doctorId) => {
  live.refresh();
  await sendAlerts(doctorId);
};

// Pasien: posisi antrean hari ini
router.get('/mine', allow('patient'), async (req, res) => {
  const mine = await Appointment.find({
    patient: req.user.id, status: { $in: ['booked', 'checked_in', 'in_progress'] }, slotStart: todayRange(),
  });
  const queue = [];
  for (const a of mine) {
    const item = (await buildQueue(a.doctor)).find((x) => String(x.appointment._id) === String(a._id));
    queue.push({
      id: a._id, status: a.status, number: item.number, current: item.current,
      ahead: item.ahead, eta: item.eta,
    });
  }
  res.json({ queue });
});

// Dokter
const doctor = [allow('doctor'), async (req, res, next) => {
  req.doctor = await DoctorProfile.findOne({ user: req.user.id, status: 'approved' });
  return req.doctor ? next() : res.status(403).json({ message: 'Akun dokter belum disetujui' });
}];

router.get('/today', doctor, async (req, res) => {
  res.json({
    queue: (await buildQueue(req.doctor._id)).map(({ appointment: a, number, eta }) => ({
      id: a._id, number, eta, status: a.status, patientName: a.patient?.name, slotStart: a.slotStart,
    })),
  });
});

router.post('/next', doctor, async (req, res) => {
  const base = { doctor: req.doctor._id, slotStart: todayRange() };
  if (await Appointment.exists({ ...base, status: 'in_progress' }))
    return res.status(409).json({ message: 'Selesaikan pasien yang sedang diperiksa dulu' });
  const next = await Appointment.findOneAndUpdate(
    { ...base, status: { $in: ['booked', 'checked_in'] } },
    { status: 'in_progress', startedAt: new Date() },
    { sort: { slotStart: 1 }, returnDocument: 'after' }
  );
  if (!next) return res.status(404).json({ message: 'Tidak ada pasien menunggu' });
  await notify(next.patient, `call:${next._id}`, 'Sekarang giliranmu', 'Silakan masuk ke ruang periksa.');
  await changed(req.doctor._id);
  res.json({ message: 'Pasien dipanggil' });
});

router.post('/:id/finish', doctor, async (req, res) => {
  const done = isValidObjectId(req.params.id) && (await Appointment.findOneAndUpdate(
    { _id: req.params.id, doctor: req.doctor._id, status: 'in_progress' },
    { status: 'completed', finishedAt: new Date() }
  ));
  if (!done) return res.status(404).json({ message: 'Tidak sedang diperiksa' });
  await changed(req.doctor._id);
  res.json({ message: 'Pemeriksaan selesai' });
});

router.post('/:id/cancel', doctor, async (req, res) => {
  const a = isValidObjectId(req.params.id) && (await Appointment.findOneAndUpdate(
    { _id: req.params.id, doctor: req.doctor._id, status: { $in: ['booked', 'checked_in'] } },
    { status: 'cancelled' }
  ));
  if (!a) return res.status(404).json({ message: 'Janji tidak bisa dibatalkan' });
  await audit(req.user.id, 'appointment_cancelled_by_doctor', a._id);
  await notify(a.patient, `cancel:${a._id}`, 'Janji temu dibatalkan dokter',
    `Janji pada ${format(a.slotStart)} dibatalkan. Silakan pesan jadwal lain.`);
  await changed(req.doctor._id);
  res.json({ message: 'Janji dibatalkan' });
});

module.exports = router;
