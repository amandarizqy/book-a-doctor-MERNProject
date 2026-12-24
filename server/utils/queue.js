const { Appointment, Schedule, DoctorProfile } = require('../models');
const { clinicDate } = require('./slots');
const { notify, format } = require('./notify');

const OFFSET = process.env.CLINIC_UTC_OFFSET || '+07:00';
const todayRange = () => {
  const start = new Date(`${clinicDate(new Date())}T00:00:00${OFFSET}`);
  return { $gte: start, $lt: new Date(start.getTime() + 864e5) };
};

// Today's queue for one doctor, including estimated appointment times
async function buildQueue(doctorId) {
  const list = await Appointment.find({
    doctor: doctorId, status: { $ne: 'cancelled' }, slotStart: todayRange(),
  }).sort('slotStart').populate('patient', 'name');

  const done = list.filter((a) => a.startedAt && a.finishedAt);
  const schedule = await Schedule.findOne({ doctor: doctorId });
  const average = done.length
    ? done.reduce((sum, a) => sum + (a.finishedAt - a.startedAt), 0) / done.length
    : (schedule?.slotMinutes || 15) * 60000;

  const current = list.find((a) => a.status === 'in_progress');
  let free = Date.now() + (current ? Math.max(0, average - (Date.now() - current.startedAt)) : 0);
  let ahead = current ? 1 : 0;

  return list.map((a, i) => {
    const item = { appointment: a, number: i + 1, current: current ? list.indexOf(current) + 1 : null };
    if (['booked', 'checked_in'].includes(a.status)) {
      const eta = Math.max(free, a.slotStart.getTime());
      item.ahead = ahead;
      item.eta = new Date(eta);
      free = eta + average;
      ahead += 1;
    }
    return item;
  });
}

// Notify patients whose turn is approaching or is delayed by more than 15 minutes
async function sendAlerts(doctorId) {
  for (const { appointment: a, ahead, eta } of await buildQueue(doctorId)) {
    if (!eta) continue;
    const id = `${a._id}:${a.slotStart.getTime()}`;
    if (ahead <= 1 && eta - Date.now() < 30 * 60000)
      await notify(a.patient._id, `turn:${id}`, 'Your turn is approaching', `Estimated time: ${format(eta)}.`);
    if (eta - a.slotStart > 15 * 60000)
      await notify(a.patient._id, `delay:${id}`, 'The doctor is delayed', `Your estimated time is now ${format(eta)}.`);
  }
}

async function runReminders() {
  const soon = await Appointment.find({
    status: 'booked', slotStart: { $gt: new Date(), $lte: new Date(Date.now() + 864e5) },
  });
  for (const a of soon)
    await notify(a.patient, `reminder:${a._id}:${a.slotStart.getTime()}`, 'Appointment reminder',
      `Your appointment is scheduled for ${format(a.slotStart)}.`);

  const doctors = await Appointment.distinct('doctor', {
    status: { $in: ['booked', 'checked_in', 'in_progress'] }, slotStart: todayRange(),
  });
  for (const id of doctors) await sendAlerts(id);
}

module.exports = { buildQueue, sendAlerts, runReminders, todayRange };
