const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const { Appointment, DoctorProfile } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { clinicDate } = require('../utils/slots');
const freeSlots = require('../utils/availability');
const { notExpired } = require('../utils/license');
const audit = require('../utils/audit');
const { notify, format } = require('../utils/notify');

router.use(protect);

// Confirm to the patient and update the currently open screen
const tell = (a, type, title) =>
  notify(a.patient, `${type}:${a._id}:${a.slotStart.getTime()}`, title, `Schedule: ${format(a.slotStart)}.`);

// Return the slot time if it is still available; otherwise, return null
async function openSlot(doctorId, value) {
  const time = new Date(typeof value === 'string' ? value : NaN);
  if (Number.isNaN(time.getTime())) return null;
  if (!(await DoctorProfile.exists({ _id: doctorId, status: 'approved', ...notExpired() }))) return null;
  const free = await freeSlots(doctorId, clinicDate(time));
  return free.find((s) => s.getTime() === time.getTime()) || null;
}

const clash = (patient, slotStart) =>
  Appointment.exists({ patient, slotStart, status: { $ne: 'cancelled' } });
const taken = (res) => res.status(409).json({ message: 'Slot is no longer available' });
const busy = (res) => res.status(409).json({ message: 'You already have an appointment at that time' });

router.post('/', allow('patient'), async (req, res) => {
  const { doctorId, slotStart } = req.body || {};
  if (!isValidObjectId(doctorId)) return res.status(400).json({ message: 'Invalid doctor' });
  const slot = await openSlot(doctorId, slotStart);
  if (!slot) return taken(res);
  if (await clash(req.user.id, slot)) return busy(res);
  try {
    const appointment = await Appointment.create({ patient: req.user.id, doctor: doctorId, slotStart: slot });
    await audit(req.user.id, 'appointment_booked', appointment._id);
    await tell(appointment, 'booked', 'Appointment confirmed');
    res.status(201).json({ appointment });
  } catch (err) {
    if (err.code === 11000) return taken(res); // another patient got there first
    throw err;
  }
});

router.get('/mine', allow('patient', 'doctor'), async (req, res) => {
  let filter = { patient: req.user.id };
  if (req.user.role === 'doctor') {
    const profile = await DoctorProfile.findOne({ user: req.user.id });
    if (!profile) return res.json({ appointments: [] });
    filter = { doctor: profile._id };
  }
  const list = await Appointment.find(filter)
    .sort({ slotStart: -1 })
    .populate('patient', 'name')
    .populate({ path: 'doctor', select: 'specialty user', populate: { path: 'user', select: 'name' } });
  res.json({
    appointments: list.map((a) => ({
      id: a._id, slotStart: a.slotStart, status: a.status, doctorId: a.doctor?._id,
      doctorName: a.doctor?.user?.name, specialty: a.doctor?.specialty, patientName: a.patient?.name,
    })),
  });
});

// Only the patient's own booked appointments that have not passed can be changed
async function ownUpcoming(req) {
  if (!isValidObjectId(req.params.id)) return null;
  return Appointment.findOne({
    _id: req.params.id, patient: req.user.id, status: 'booked', slotStart: { $gt: new Date() },
  });
}
const notFound = (res) => res.status(404).json({ message: 'Appointment cannot be changed' });

router.patch('/:id/cancel', allow('patient'), async (req, res) => {
  const appointment = await ownUpcoming(req);
  if (!appointment) return notFound(res);
  appointment.status = 'cancelled';
  await appointment.save();
  await audit(req.user.id, 'appointment_cancelled', appointment._id);
  await tell(appointment, 'cancelled', 'Appointment cancelled');
  res.json({ appointment });
});

router.patch('/:id/reschedule', allow('patient'), async (req, res) => {
  const appointment = await ownUpcoming(req);
  if (!appointment) return notFound(res);
  const slot = await openSlot(appointment.doctor, req.body?.slotStart);
  if (!slot) return taken(res);
  if (await clash(req.user.id, slot)) return busy(res);
  appointment.slotStart = slot;
  try {
    await appointment.save();
  } catch (err) {
    if (err.code === 11000) return taken(res);
    throw err;
  }
  await audit(req.user.id, 'appointment_rescheduled', appointment._id);
  await tell(appointment, 'moved', 'Appointment schedule changed');
  res.json({ appointment });
});

module.exports = router;
