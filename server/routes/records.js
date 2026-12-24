const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const { VisitRecord, Appointment, DoctorProfile } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { clinicDate } = require('../utils/slots');
const freeSlots = require('../utils/availability');
const { notify, format } = require('../utils/notify');
const { notExpired } = require('../utils/license');
const audit = require('../utils/audit');
const live = require('../utils/live');

router.use(protect);

// Janji milik dokter ini yang sedang atau sudah diperiksa
async function ownVisit(req, res, next) {
  const doctor = await DoctorProfile.findOne({ user: req.user.id, status: 'approved', ...notExpired() });
  const a = doctor && isValidObjectId(req.params.id) && (await Appointment.findOne({
    _id: req.params.id, doctor: doctor._id, status: { $in: ['in_progress', 'completed'] },
  }));
  if (!a) return res.status(404).json({ message: 'Kunjungan tidak ditemukan' });
  req.visit = a;
  next();
}
const view = (r) => r && { summary: r.summary, prescription: r.prescription, followUpDate: r.followUpDate };

router.get('/mine', allow('patient'), async (req, res) => {
  const visits = await Appointment.find({ patient: req.user.id })
    .populate({ path: 'doctor', select: 'specialty user', populate: { path: 'user', select: 'name' } });
  const byId = new Map(visits.map((v) => [String(v._id), v]));
  const records = await VisitRecord.find({ appointment: { $in: visits.map((v) => v._id) } }).sort('-createdAt');
  res.json({
    records: records.map((r) => {
      const v = byId.get(String(r.appointment));
      return { id: r._id, date: v.slotStart, doctorName: v.doctor?.user?.name, specialty: v.doctor?.specialty, ...view(r) };
    }),
  });
});

router.get('/:id', allow('doctor'), ownVisit, async (req, res) => {
  res.json({ record: view(await VisitRecord.findOne({ appointment: req.visit._id })) || null });
});

router.put('/:id', allow('doctor'), ownVisit, async (req, res) => {
  const { summary, prescription = '' } = req.body || {};
  if (typeof summary !== 'string' || !summary.trim() || typeof prescription !== 'string')
    return res.status(400).json({ message: 'Ringkasan kunjungan wajib diisi' });
  await VisitRecord.findOneAndUpdate(
    { appointment: req.visit._id },
    { summary: summary.trim(), prescription: prescription.trim() },
    { upsert: true, runValidators: true }
  );
  await audit(req.user.id, 'record_saved', req.visit._id);
  await notify(req.visit.patient, `record:${req.visit._id}`, 'Catatan kunjungan tersedia', 'Buka aplikasi untuk melihatnya.');
  live.refresh();
  res.json({ message: 'Catatan disimpan' });
});

router.post('/:id/follow-up', allow('doctor'), ownVisit, async (req, res) => {
  const record = await VisitRecord.findOne({ appointment: req.visit._id });
  if (!record) return res.status(409).json({ message: 'Simpan catatan kunjungan dulu' });
  if (await Appointment.exists({ followUpOf: req.visit._id, status: { $ne: 'cancelled' } }))
    return res.status(409).json({ message: 'Kontrol ulang sudah dijadwalkan' });

  const time = new Date(typeof req.body?.slotStart === 'string' ? req.body.slotStart : NaN);
  const free = Number.isNaN(time.getTime()) ? [] : await freeSlots(req.visit.doctor, clinicDate(time));
  if (!free.some((s) => s.getTime() === time.getTime()) ||
      (await Appointment.exists({ patient: req.visit.patient, slotStart: time, status: { $ne: 'cancelled' } })))
    return res.status(409).json({ message: 'Slot tidak tersedia untuk pasien ini' });

  let next;
  try {
    next = await Appointment.create({
      patient: req.visit.patient, doctor: req.visit.doctor, slotStart: time, followUpOf: req.visit._id,
    });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'Slot sudah dipesan' });
    throw err;
  }
  record.followUpDate = time;
  await record.save();
  await audit(req.user.id, 'follow_up_booked', next._id);
  await notify(next.patient, `booked:${next._id}`, 'Jadwal kontrol ulang', `Jadwal: ${format(time)}.`);
  live.refresh();
  res.status(201).json({ message: `Kontrol ulang dijadwalkan ${format(time)}` });
});

module.exports = router;
