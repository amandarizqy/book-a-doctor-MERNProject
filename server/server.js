require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET belum diisi di .env');
  process.exit(1);
}

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth'));

app.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(409).json({ message: 'Email sudah terdaftar' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON tidak valid' });
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan di server' });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`Server jalan di http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Gagal terhubung:', err.message);
    process.exit(1);
  });
