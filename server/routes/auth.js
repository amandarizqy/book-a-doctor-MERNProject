const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { User, DoctorProfile } = require('../models');
const { protect } = require('../middleware/auth');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const sign = (u) =>
  jwt.sign({ id: String(u._id), role: u.role }, process.env.JWT_SECRET, { expiresIn: '1d' });

router.post('/register', limiter, async (req, res) => {
  const { name, email, password, role = 'patient', inviteCode, specialty, clinic, fee } = req.body || {};

  if (!isText(name) || !isText(email) || !/^\S+@\S+\.\S+$/.test(email.trim()))
    return res.status(400).json({ message: 'Nama dan email yang valid wajib diisi' });
  if (typeof password !== 'string' || password.length < 8)
    return res.status(400).json({ message: 'Password minimal 8 karakter' });
  if (!['patient', 'doctor', 'admin'].includes(role))
    return res.status(400).json({ message: 'Role tidak dikenal' });
  if (role === 'admin' && (!process.env.ADMIN_INVITE_CODE || inviteCode !== process.env.ADMIN_INVITE_CODE))
    return res.status(403).json({ message: 'Kode undangan admin salah' });
  if (role === 'doctor' && !isText(specialty))
    return res.status(400).json({ message: 'Spesialisasi wajib diisi untuk dokter' });

  const normalized = email.trim().toLowerCase();
  if (await User.findOne({ email: normalized }))
    return res.status(409).json({ message: 'Email sudah terdaftar' });

  const user = await User.create({
    name, email: normalized, role, passwordHash: await bcrypt.hash(password, 12),
  });

  if (role === 'doctor') {
    try {
      await DoctorProfile.create({ user: user._id, specialty, clinic, fee }); // status: pending
    } catch (err) {
      await User.deleteOne({ _id: user._id }); // batalkan akun setengah jadi
      throw err;
    }
  }

  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

router.post('/login', limiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!isText(email) || !isText(password))
    return res.status(400).json({ message: 'Email dan password wajib diisi' });

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const match = user?.passwordHash && (await bcrypt.compare(password, user.passwordHash));
  if (!match) return res.status(401).json({ message: 'Email atau password salah' });

  res.json({ token: sign(user), user: publicUser(user) });
});

router.get('/me', protect, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });
  res.json({ user: publicUser(user) });
});

module.exports = router;
