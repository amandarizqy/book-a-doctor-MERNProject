const nodemailer = require('nodemailer');
const { Notification, User } = require('../models');
const live = require('./live');

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
const mailer = SMTP_HOST && SMTP_USER && SMTP_PASS
  ? nodemailer.createTransport({
      host: SMTP_HOST, port: Number(SMTP_PORT || 465),
      secure: Number(SMTP_PORT || 465) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
  : null;

const format = (time) =>
  new Date(time).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'full', timeStyle: 'short' }) + ' WIB';

async function notify(user, key, title, body) {
  try {
    await Notification.create({ user, key, title, body });
    live.refresh();
  } catch (err) {
    if (err.code !== 11000) console.error('Notifikasi gagal dibuat:', err.message);
  }
}

// Kirim email yang tertunda, maksimal 3 kali percobaan
let sending = false;
async function sendPending() {
  if (sending) return;
  sending = true;
  try {
    const list = await Notification.find({ emailStatus: 'pending' }).limit(20);
    for (const n of list) {
      if (!mailer) {
        console.log(`[email belum diatur] ${n.title}`);
        n.emailStatus = 'skipped';
      } else {
        try {
          const user = await User.findById(n.user);
          await mailer.sendMail({ from: SMTP_USER, to: user.email, subject: n.title, text: n.body });
          n.emailStatus = 'sent';
        } catch (err) {
          n.attempts += 1;
          if (n.attempts >= 3) n.emailStatus = 'failed';
          console.error('Email gagal:', err.message);
        }
      }
      await n.save();
    }
  } finally {
    sending = false;
  }
}

module.exports = { notify, sendPending, format };
