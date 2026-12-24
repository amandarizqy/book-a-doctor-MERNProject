const router = require('express').Router();
const multer = require('multer');
const mongoose = require('mongoose');
const { DoctorProfile } = require('../models');
const { protect, allow } = require('../middleware/auth');
const audit = require('../utils/audit');

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'licenses' });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 2 } });
const types = [
  ['255044462d', 'application/pdf'], ['ffd8ff', 'image/jpeg'], ['89504e470d0a1a0a', 'image/png'],
];
const detect = (file) => file && types.find(([h]) => file.buffer.toString('hex', 0, 8).startsWith(h))?.[1];
const endOfDay = (d) => {
  const time = new Date(`${d}T23:59:59+07:00`);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(time.getTime()) ? time : null;
};
const save = async (file, type) => {
  const stream = bucket().openUploadStream(`${type}-${Date.now()}`, { metadata: { type: detect(file) } });
  await new Promise((ok, fail) => stream.on('finish', ok).on('error', fail).end(file.buffer));
  return String(stream.id);
};

router.use(protect);

router.post('/', allow('doctor'), upload.fields([{ name: 'str', maxCount: 1 }, { name: 'sip', maxCount: 1 }]),
  async (req, res) => {
    const { strNumber, sipNumber, strExpiresAt, sipExpiresAt } = req.body || {};
    const str = req.files?.str?.[0];
    const sip = req.files?.sip?.[0];
    if (!detect(str) || !detect(sip))
      return res.status(400).json({ message: 'Unggah STR dan SIP dalam bentuk PDF, JPG, atau PNG' });
    if (typeof strNumber !== 'string' || !strNumber.trim() || typeof sipNumber !== 'string' || !sipNumber.trim())
      return res.status(400).json({ message: 'Nomor STR dan SIP wajib diisi' });
    const sipDate = endOfDay(sipExpiresAt);
    const strDate = strExpiresAt ? endOfDay(strExpiresAt) : null; // STR seumur hidup boleh kosong
    if (!sipDate || sipDate < new Date() || (strExpiresAt && (!strDate || strDate < new Date())))
      return res.status(400).json({ message: 'Tanggal berlaku harus di masa depan' });

    const profile = await DoctorProfile.findOne({ user: req.user.id });
    if (!profile) return res.status(404).json({ message: 'Profil dokter tidak ditemukan' });
    const old = [profile.str?.fileKey, profile.sip?.fileKey].filter(Boolean);
    profile.str = { number: strNumber.trim(), fileKey: await save(str, 'str'), expiresAt: strDate };
    profile.sip = { number: sipNumber.trim(), fileKey: await save(sip, 'sip'), expiresAt: sipDate };
    profile.status = 'pending'; // dokumen baru harus diperiksa ulang
    await profile.save();
    for (const key of old) await bucket().delete(new mongoose.Types.ObjectId(key)).catch(() => {});
    await audit(req.user.id, 'license_submitted', profile._id);
    res.json({ message: 'Dokumen dikirim, menunggu pemeriksaan admin' });
  });

// Hanya admin yang boleh membuka dokumen izin
router.get('/:id/:type', allow('admin'), async (req, res) => {
  const { id, type } = req.params;
  const profile = mongoose.isValidObjectId(id) && ['str', 'sip'].includes(type) && (await DoctorProfile.findById(id));
  const key = profile && profile[type]?.fileKey;
  if (!key) return res.status(404).json({ message: 'Dokumen belum diunggah' });
  const _id = new mongoose.Types.ObjectId(key);
  const [info] = await bucket().find({ _id }).toArray();
  if (!info) return res.status(404).json({ message: 'Dokumen tidak ditemukan' });
  res.type(info.metadata.type).attachment(`${type}.${info.metadata.type.split('/')[1]}`)
    .set('X-Content-Type-Options', 'nosniff');
  bucket().openDownloadStream(_id).on('error', () => res.destroy()).pipe(res);
});

module.exports = router;
