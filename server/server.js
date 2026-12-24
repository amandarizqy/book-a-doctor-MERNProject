require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const connectDB = require('./config/db');
const live = require('./utils/live');
const { sendPending } = require('./utils/notify');
const { runReminders } = require('./utils/queue');
const { licenseReminders } = require('./utils/license');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set in .env');
  process.exit(1);
}

const app = express();
const origin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(cors({ origin }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/queue', require('./routes/queue'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/license', require('./routes/license'));
app.use('/api/records', require('./routes/records'));

app.use((err, req, res, next) => {
  if (err.name === 'MulterError') return res.status(400).json({ message: 'Maximum file size is 5 MB' });
  if (err.code === 11000) return res.status(409).json({ message: 'Email is already registered' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ message: 'An error occurred on the server' });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => {
    const server = http.createServer(app);
    live.start(server, origin);
    server.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));

    // Scheduled tasks: reminders, queue alerts, and email delivery
    const safe = (job) => () => job().catch((err) => console.error(err.message));
    setInterval(safe(runReminders), 60000);
    setInterval(safe(sendPending), 10000);
    setInterval(safe(licenseReminders), 60 * 60000);
    safe(runReminders)();
    safe(licenseReminders)();
  })
  .catch((err) => {
    console.error('Failed to connect:', err.message);
    process.exit(1);
  });
