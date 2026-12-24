// Seed sample data: node scripts/seed.js
// Remove sample data: node scripts/seed.js --hapus
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const m = require('../models');
const { slotsFor, clinicDate } = require('../utils/slots');

const DOMAIN = '@dummy.test'; // sample data marker
const PASSWORD = 'dummy12345';
const doctorsData = [
  ['dr. Sari Wulandari', 'sari', 'Anak', 'Klinik Sehat Bersama', 150000],
  ['dr. Budi Santoso', 'budi', 'Umum', 'Klinik Sehat Bersama', 100000],
  ['drg. Rina Kartika', 'rina', 'Gigi', 'Klinik Senyum', 200000],
];
const patientsData = [['Andi Pratama', 'andi'], ['Dewi Lestari', 'dewi'], ['Fajar Nugroho', 'fajar']];

// Only deletes data belonging to @dummy.test accounts
async function clear() {
  const users = await m.User.find({ email: /@dummy\.test$/ });
  const ids = users.map((u) => u._id);
  const profiles = await m.DoctorProfile.find({ user: { $in: ids } });
  const doctorIds = profiles.map((p) => p._id);
  const visits = await m.Appointment.find({ $or: [{ patient: { $in: ids } }, { doctor: { $in: doctorIds } }] });
  const visitIds = visits.map((v) => v._id);
  await m.VisitRecord.deleteMany({ appointment: { $in: visitIds } });
  await m.MedicalDocument.deleteMany({ appointment: { $in: visitIds } });
  await m.Appointment.deleteMany({ _id: { $in: visitIds } });
  await m.Schedule.deleteMany({ doctor: { $in: doctorIds } });
  await m.DoctorProfile.deleteMany({ _id: { $in: doctorIds } });
  await m.Notification.deleteMany({ user: { $in: ids } });
  await m.User.deleteMany({ _id: { $in: ids } });
}

async function seed() {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const addUser = (name, tag, role) =>
    m.User.create({ name, email: tag + DOMAIN, role, passwordHash, isVerified: true });

  await addUser('Sample Admin', 'admin', 'admin');
  const patients = [];
  for (const [name, tag] of patientsData) patients.push(await addUser(name, tag, 'patient'));

  const doctors = [];
  const nextYear = new Date(Date.now() + 365 * 864e5);
  for (const [name, tag, specialty, clinic, fee] of doctorsData) {
    const user = await addUser(name, tag, 'doctor');
    const profile = await m.DoctorProfile.create({
      user: user._id, specialty, clinic, fee, status: 'approved',
      str: { number: `STR-${tag}` }, sip: { number: `SIP-${tag}`, expiresAt: nextYear },
    });
    await m.Schedule.insertMany([0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      doctor: profile._id, dayOfWeek, startTime: '08:00', endTime: '22:00', slotMinutes: 30,
    })));
    doctors.push(profile);
  }

  // Appointments for dr. Sari: today if slots are available, otherwise tomorrow
  const schedules = await m.Schedule.find({ doctor: doctors[0]._id });
  const free = (date) => slotsFor(schedules, date).filter((s) => s > new Date());
  let slots = free(clinicDate(new Date()));
  if (slots.length < 3) slots = free(clinicDate(new Date(Date.now() + 864e5)));
  for (let i = 0; i < 3; i += 1)
    await m.Appointment.create({ patient: patients[i]._id, doctor: doctors[0]._id, slotStart: slots[i] });

  // One completed past visit with complete records
  const past = slotsFor(schedules, clinicDate(new Date(Date.now() - 7 * 864e5)))[2];
  const done = await m.Appointment.create({
    patient: patients[0]._id, doctor: doctors[0]._id, slotStart: past,
    status: 'completed', startedAt: past, finishedAt: new Date(past.getTime() + 15 * 60000),
  });
  await m.VisitRecord.create({
    appointment: done._id, summary: 'Mild fever (sample data).', prescription: 'Rest and drink plenty of fluids.',
  });
}

(async () => {
  try {
    await connectDB();
    await clear();
    if (process.argv.includes('--hapus')) {
      console.log('Sample data deleted');
    } else {
      await seed();
      console.log(`Sample data created. Password for all accounts: ${PASSWORD}`);
      console.table([
        { role: 'admin', email: 'admin' + DOMAIN },
        ...doctorsData.map((d) => ({ role: 'doctor', email: d[1] + DOMAIN })),
        ...patientsData.map((p) => ({ role: 'patient', email: p[1] + DOMAIN })),
      ]);
    }
  } catch (err) {
    console.error('Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();