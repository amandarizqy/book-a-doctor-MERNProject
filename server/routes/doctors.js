const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const { DoctorProfile, Schedule } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { isDate, toMin } = require('../utils/slots');
const freeSlots = require('../utils/availability');
const { notExpired } = require('../utils/license');

const like = (v) => new RegExp(v.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

router.use(protect);

// Doctor: own profile and schedule
router.get('/me', allow('doctor'), async (req, res) => {
  const profile = await DoctorProfile.findOne({ user: req.user.id });
  if (!profile) return res.status(404).json({ message: 'Doctor profile not found' });
  res.json({ profile, schedules: await Schedule.find({ doctor: profile._id }).sort('dayOfWeek') });
});

router.put('/me/schedule', allow('doctor'), async (req, res) => {
  const { days, startTime, endTime, slotMinutes } = req.body || {};
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const minutes = Number(slotMinutes);
  if (!Array.isArray(days) || !days.length || !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))
    return res.status(400).json({ message: 'Select at least one day' });
  if (!time.test(startTime) || !time.test(endTime) || toMin(endTime) <= toMin(startTime))
    return res.status(400).json({ message: 'End time must be after start time' });
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 120)
    return res.status(400).json({ message: 'Slot duration must be between 5 and 120 minutes' });

  const profile = await DoctorProfile.findOne({ user: req.user.id });
  if (!profile) return res.status(404).json({ message: 'Doctor profile not found' });
  await Schedule.deleteMany({ doctor: profile._id });
  await Schedule.insertMany(
    [...new Set(days)].map((dayOfWeek) => ({
      doctor: profile._id, dayOfWeek, startTime, endTime, slotMinutes: minutes,
    }))
  );
  res.json({ message: 'Schedule saved' });
});

// Find doctors who have been approved
router.get('/', async (req, res) => {
  const { specialty, clinic, date } = req.query;
  const filter = { status: 'approved', ...notExpired() };
  if (typeof specialty === 'string' && specialty.trim()) filter.specialty = like(specialty);
  if (typeof clinic === 'string' && clinic.trim()) filter.clinic = like(clinic);

  let doctors = await DoctorProfile.find(filter).populate('user', 'name');
  if (date) {
    if (!isDate(date)) return res.status(400).json({ message: 'Invalid date' });
    const free = await Promise.all(doctors.map((d) => freeSlots(d._id, date)));
    doctors = doctors.filter((_, i) => free[i].length);
  }
  res.json({
    doctors: doctors.filter((d) => d.user).map((d) => ({
      id: d._id, name: d.user.name, specialty: d.specialty, clinic: d.clinic, fee: d.fee,
    })),
  });
});

router.get('/:id/slots', async (req, res) => {
  const { date } = req.query;
  if (!isValidObjectId(req.params.id) || !isDate(date))
    return res.status(400).json({ message: 'Invalid doctor or date' });
  if (!(await DoctorProfile.exists({ _id: req.params.id, status: 'approved', ...notExpired() })))
    return res.status(404).json({ message: 'Doctor unavailable' });
  res.json({ slots: await freeSlots(req.params.id, date) });
});

module.exports = router;
