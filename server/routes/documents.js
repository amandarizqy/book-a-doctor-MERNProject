const router = require('express').Router();
const multer = require('multer');
const mongoose = require('mongoose');
const { MedicalDocument, Appointment, DoctorProfile } = require('../models');
const { protect, allow } = require('../middleware/auth');
const live = require('../utils/live');

// Files are stored in MongoDB (GridFS), so no additional service is needed
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'files' });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

// Check the file contents, not only the name or type submitted by the browser
function detect(buffer) {
  const hex = buffer.subarray(0, 8).toString('hex');
  if (hex.startsWith('255044462d')) return 'application/pdf';
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex === '89504e470d0a1a0a') return 'image/png';
  return null;
}

// The patient who owns the appointment or the assigned doctor
async function access(req, appointmentId) {
  if (!mongoose.isValidObjectId(appointmentId)) return null;
  const a = await Appointment.findById(appointmentId);
  if (!a) return null;
  if (req.user.role === 'patient' && String(a.patient) === req.user.id) return a;
  if (req.user.role === 'doctor' &&
      (await DoctorProfile.exists({ _id: a.doctor, user: req.user.id, status: 'approved' }))) return a;
  return null;
}
const denied = (res) => res.status(404).json({ message: 'Document or appointment not found' });
const view = (d) => ({ id: d._id, name: d.fileName, size: d.size, reviewed: !!d.reviewedAt });

router.use(protect);

router.get('/appointment/:id', async (req, res) => {
  if (!(await access(req, req.params.id))) return denied(res);
  const list = await MedicalDocument.find({ appointment: req.params.id }).sort('createdAt');
  res.json({ documents: list.map(view) });
});

router.post('/appointment/:id', allow('patient'), upload.single('file'), async (req, res) => {
  const a = await access(req, req.params.id);
  if (!a) return denied(res);
  if (!['booked', 'checked_in'].includes(a.status))
    return res.status(409).json({ message: 'This appointment no longer accepts files' });
  const type = req.file && detect(req.file.buffer);
  if (!type) return res.status(400).json({ message: 'Only PDF, JPG, or PNG files are allowed' });
  if ((await MedicalDocument.countDocuments({ appointment: a._id })) >= 5)
    return res.status(409).json({ message: 'Maximum of 5 files per appointment' });

  const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(0, 150);
  const stream = bucket().openUploadStream(name);
  await new Promise((resolve, reject) => stream.on('finish', resolve).on('error', reject).end(req.file.buffer));
  const doc = await MedicalDocument.create({
    appointment: a._id, patient: a.patient, fileKey: String(stream.id),
    fileName: name, mimeType: type, size: req.file.size,
  });
  live.refresh();
  res.status(201).json({ document: view(doc) });
});

async function find(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const doc = await MedicalDocument.findById(req.params.id);
  return doc && (await access(req, doc.appointment)) ? doc : null;
}

router.get('/:id', async (req, res) => {
  const doc = await find(req);
  if (!doc) return denied(res);
  if (req.user.role === 'doctor' && !doc.reviewedAt) {
    doc.reviewedAt = new Date();
    await doc.save();
    live.refresh();
  }
  res.type(doc.mimeType).attachment(doc.fileName).set('X-Content-Type-Options', 'nosniff');
  bucket().openDownloadStream(new mongoose.Types.ObjectId(doc.fileKey))
    .on('error', () => res.destroy())
    .pipe(res);
});

router.delete('/:id', allow('patient'), async (req, res) => {
  const doc = await find(req);
  if (!doc) return denied(res);
  // Ensure reviewedAt is empty while deleting the document
  const removed = await MedicalDocument.findOneAndDelete({ _id: doc._id, reviewedAt: null });
  if (!removed) return res.status(409).json({ message: 'The file has been reviewed by the doctor and cannot be deleted' });
  await bucket().delete(new mongoose.Types.ObjectId(removed.fileKey));
  live.refresh();
  res.json({ message: 'File deleted' });
});

module.exports = router;
