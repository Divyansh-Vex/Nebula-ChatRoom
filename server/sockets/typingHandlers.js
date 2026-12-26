const { getRoomIfMember } = require('./roomAccess');

const TYPING_TIMEOUT_MS = 3000;

// In-memory map of active typing timers, keyed by `${roomId}:${userId}`.
// This is per-process state (same tradeoff as presence - see presenceHandlers.js).
const typingTimers = new Map();

function registerTypingHandlers(io, socket) {
  socket.on('typing:start', async ({ roomId }) => {
    // We don't ack typing events (no callback) - they're fire-and-forget
    // and frequent, so we keep the DB check but skip the extra round trip
    // of an acknowledgement.
    const room = await getRoomIfMember(roomId, socket.user.id);
    if (!room) return;

    const key = `${roomId}:${socket.user.id}`;

    // If they were already typing, just reset the expiry clock
    // instead of broadcasting a duplicate typing:update.
    const alreadyTyping = typingTimers.has(key);
    clearTimeout(typingTimers.get(key)?.timer);

    const timer = setTimeout(() => {
      typingTimers.delete(key);
      socket.to(roomId).emit('typing:update', {
        userId: socket.user.id,
        username: socket.user.username,
        isTyping: false,
      });
    }, TYPING_TIMEOUT_MS);

    typingTimers.set(key, { timer });

    if (!alreadyTyping) {
      socket.to(roomId).emit('typing:update', {
        userId: socket.user.id,
        username: socket.user.username,
        isTyping: true,
      });
    }
  });

  socket.on('typing:stop', ({ roomId }) => {
    const key = `${roomId}:${socket.user.id}`;
    const entry = typingTimers.get(key);
    if (!entry) return; // wasn't marked as typing, nothing to clean up

    clearTimeout(entry.timer);
    typingTimers.delete(key);

    socket.to(roomId).emit('typing:update', {
      userId: socket.user.id,
      username: socket.user.username,
      isTyping: false,
    });
  });

  // If the socket disconnects entirely while typing, clear its timers too -
  // otherwise a dead socket's timer still fires 3s later, which is harmless
  // but wasteful, and we'd rather clean up immediately.
  socket.on('disconnect', () => {
    for (const [key, entry] of typingTimers.entries()) {
      if (key.endsWith(`:${socket.user.id}`)) {
        clearTimeout(entry.timer);
        typingTimers.delete(key);
        const roomId = key.split(':')[0];
        socket.to(roomId).emit('typing:update', {
          userId: socket.user.id,
          username: socket.user.username,
          isTyping: false,
        });
      }
    }
  });
}

module.exports = registerTypingHandlers;