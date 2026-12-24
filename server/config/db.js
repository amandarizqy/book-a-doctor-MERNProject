const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const mongoose = require('mongoose');

module.exports = async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI belum diisi di .env');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Terhubung ke database:', mongoose.connection.name);
};
