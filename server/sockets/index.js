const socketAuth = require('./socketAuth');
const registerChatHandlers = require('./chatHandlers');
const registerTypingHandlers = require('./typingHandlers');
const { registerPresenceHandlers } = require('./presenceHandlers');

function initSockets(io) {
  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.user.username} (${socket.id})`);

    registerChatHandlers(io, socket);
    registerTypingHandlers(io, socket);
    registerPresenceHandlers(io, socket);

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.user.username} (${socket.id})`);
    });
  });
}

module.exports = initSockets;