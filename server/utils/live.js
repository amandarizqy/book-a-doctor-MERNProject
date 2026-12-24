const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
let io;

// Hanya mengirim sinyal "ada perubahan", data diambil ulang lewat API
exports.start = (httpServer, origin) => {
  io = new Server(httpServer, { cors: { origin } });
  io.use((socket, next) => {
    try {
      jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
};
exports.refresh = () => io?.emit('refresh');
