require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const models = require('../models');

(async () => {
  try {
    await connectDB();
    for (const m of Object.values(models)) {
      await m.init(); // membuat collection dan index
      console.log('OK', m.collection.name);
    }
  } catch (err) {
    console.error('Gagal:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
