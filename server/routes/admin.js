const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const { DoctorProfile, AuditLog, Appointment, User } = require('../models');
const audit = require('../utils/audit');
const { isDate } = require('../utils/slots');
const { notify, format } = require('../utils/notify');
const live = require('../utils/live');
const { protect, allow } = require('../middleware/auth');

router.use(protect, allow('admin'));

router.get('/doctors', async (req, res) => {
  const list = await DoctorProfile.find({ status: 'pending' }).populate('user', 'name email');
  res.json({
    doctors: list.map((d) => ({
      id: d._id, name: d.user?.name, email: d.user?.email, specialty: d.specialty, clinic: d.clinic,
      str: d.str?.fileKey && { number: d.str.number, expiresAt: d.str.expiresAt },
      sip: d.sip?.fileKey && { number: d.sip.number, expiresAt: d.sip.expiresAt },
    })),
  });
});

router.patch('/doctors/:id', async (req, res) => {
  const { status, reason } = req.body || {};
  if (!isValidObjectId(req.params.id) || !['approved', 'rejected'].includes(status))
    return res.status(400).json({ message: 'Invalid request' });
  if (status === 'rejected' && (typeof reason !== 'string' || !reason.trim()))
    return res.status(400).json({ message: 'Rejection reason is required' });

  const doctor = await DoctorProfile.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { status, rejectionReason: status === 'rejected' ? reason.trim() : null },
    { returnDocument: 'after' }
  );
  if (!doctor) return res.status(404).json({ message: 'Application not found' });
  await audit(req.user.id, `doctor_${status}`, doctor._id, reason);
  res.json({ message: status === 'approved' ? 'Doctor approved' : 'Doctor rejected' });
});

const statuses = ['booked', 'checked_in', 'in_progress', 'completed', 'cancelled'];
const withNames = [
  { path: 'patient', select: 'name' },
  { path: 'doctor', select: 'user', populate: { path: 'user', select: 'name' } },
];

router.get('/appointments', async (req, res) => {
  const { date, doctor, status } = req.query;
  const filter = {};
  if (isDate(date)) {
    const start = new Date(`${date}T00:00:00+07:00`);
    filter.slotStart = { $gte: start, $lt: new Date(start.getTime() + 864e5) };
  }
  if (statuses.includes(status)) filter.status = status;
  if (typeof doctor === 'string' && doctor.trim()) {
    const name = new RegExp(doctor.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find({ role: 'doctor', name });
    const profiles = await DoctorProfile.find({ user: { $in: users.map((u) => u._id) } });
    filter.doctor = { $in: profiles.map((p) => p._id) };
  }
  const list = await Appointment.find(filter).sort('-slotStart').limit(100).populate(withNames);
  res.json({
    appointments: list.map((a) => ({
      id: a._id, slotStart: a.slotStart, status: a.status,
      patientName: a.patient?.name, doctorName: a.doctor?.user?.name,
    })),
  });
});

// Dispute resolution: change the status with a reason
router.patch('/appointments/:id', async (req, res) => {
  const { status, reason } = req.body || {};
  if (!isValidObjectId(req.params.id) || !['booked', 'completed', 'cancelled'].includes(status))
    return res.status(400).json({ message: 'Invalid request' });
  if (typeof reason !== 'string' || !reason.trim())
    return res.status(400).json({ message: 'Reason is required' });
  const a = await Appointment.findById(req.params.id);
  if (!a) return res.status(404).json({ message: 'Appointment not found' });
  if (a.status === status) return res.status(409).json({ message: 'Status is unchanged' });
  const before = a.status;
  a.status = status;
  if (status === 'booked') a.startedAt = a.finishedAt = undefined;
  try {
    await a.save();
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'Slot is already used by another appointment' });
    throw err;
  }
  await audit(req.user.id, `override_${before}_to_${status}`, a._id, reason.trim());
  await notify(a.patient, `override:${a._id}:${Date.now()}`, 'Admin changed the appointment status',
    `Appointment ${format(a.slotStart)}. Reason: ${reason.trim()}`);
  live.refresh();
  res.json({ message: 'Status changed' });
});

router.get('/audit', async (req, res) => {
  const list = await AuditLog.find().sort('-createdAt').limit(100).populate('actor', 'name role');
  res.json({
    logs: list.map((l) => ({
      id: l._id, at: l.createdAt, actor: l.actor?.name, role: l.actor?.role,
      action: l.action, target: l.targetId, reason: l.reason,
    })),
  });
});

module.exports = router;
