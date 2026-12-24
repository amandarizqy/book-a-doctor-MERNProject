const { Schema, model } = require('mongoose');
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const opts = { timestamps: true };

// D1: Users
const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, select: false }, // empty when logging in via Google
  googleId: String,
  role: { type: String, enum: ['patient', 'doctor', 'admin'], default: 'patient' },
  isVerified: { type: Boolean, default: false },
}, opts));

// D2: Doctor profiles & licenses
const DoctorProfile = model('DoctorProfile', new Schema({
  user: { ...ref('User'), unique: true },
  specialty: { type: String, required: true, index: true },
  clinic: String,
  fee: { type: Number, min: 0 },
  str: { number: String, fileKey: String, expiresAt: Date },
  sip: { number: String, fileKey: String, expiresAt: Date },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  rejectionReason: String,
}, opts));

// D3: Schedules
const Schedule = model('Schedule', new Schema({
  doctor: ref('DoctorProfile'),
  dayOfWeek: { type: Number, min: 0, max: 6, required: true },
  startTime: { type: String, required: true }, // "09:00"
  endTime: { type: String, required: true },
  slotMinutes: { type: Number, default: 15, min: 5 },
}, opts));

// D3: Appointments
const appointmentSchema = new Schema({
  patient: ref('User'),
  doctor: ref('DoctorProfile'),
  slotStart: { type: Date, required: true },
  status: {
    type: String,
    enum: ['booked', 'checked_in', 'in_progress', 'completed', 'cancelled'],
    default: 'booked',
  },
  queueNumber: Number,
  startedAt: Date,
  finishedAt: Date,
  followUpOf: { type: Schema.Types.ObjectId, ref: 'Appointment' },
}, opts);
// One doctor cannot have two active appointments in the same slot
appointmentSchema.index(
  { doctor: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'checked_in', 'in_progress', 'completed'] },
    },
  }
);
appointmentSchema.index({ patient: 1, slotStart: -1 });
const Appointment = model('Appointment', appointmentSchema);

// D4: Medical documents (files are stored in S3; this contains only metadata)
const MedicalDocument = model('MedicalDocument', new Schema({
  appointment: { ...ref('Appointment'), index: true },
  patient: ref('User'),
  fileKey: { type: String, required: true },
  fileName: String,
  mimeType: String,
  size: Number,
  reviewedAt: Date,
}, opts));

// D5: Visit records & prescriptions
const VisitRecord = model('VisitRecord', new Schema({
  appointment: { ...ref('Appointment'), unique: true },
  summary: { type: String, required: true },
  prescription: String,
  followUpDate: Date,
}, opts));

// D6: Audit logs
const AuditLog = model('AuditLog', new Schema({
  actor: ref('User'),
  action: { type: String, required: true },
  targetId: Schema.Types.ObjectId,
  reason: String,
}, { timestamps: { createdAt: true, updatedAt: false } }));

// In-app notification and email delivery queue
const notificationSchema = new Schema({
  user: { ...ref('User'), index: true },
  key: { type: String, required: true, unique: true }, // prevents duplicate delivery
  title: { type: String, required: true },
  body: { type: String, required: true },
  emailStatus: { type: String, enum: ['pending', 'sent', 'failed', 'skipped'], default: 'pending' },
  attempts: { type: Number, default: 0 },
}, opts);
const Notification = model('Notification', notificationSchema);

module.exports = { User, DoctorProfile, Schedule, Appointment, MedicalDocument, VisitRecord, AuditLog, Notification };
