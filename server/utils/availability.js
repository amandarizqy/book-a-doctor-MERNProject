const { Schedule, Appointment } = require('../models');
const { slotsFor } = require('./slots');

// Slots that have not passed and have not been booked
module.exports = async function freeSlots(doctorId, date) {
  const slots = slotsFor(await Schedule.find({ doctor: doctorId }), date).filter((s) => s > new Date());
  if (!slots.length) return [];
  const taken = await Appointment.find({
    doctor: doctorId, slotStart: { $in: slots }, status: { $ne: 'cancelled' },
  });
  const used = new Set(taken.map((a) => a.slotStart.getTime()));
  return slots.filter((s) => !used.has(s.getTime()));
};
