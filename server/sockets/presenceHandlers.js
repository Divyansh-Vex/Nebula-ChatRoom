const { getRoomIfMember } = require('./roomAccess');

// roomId -> Map<userId, { username, socketIds: Set<string> }>
// socketIds is a Set because the same user can have multiple tabs/devices
// open at once; they should only disappear from presence when ALL of
// their sockets have left/disconnected, not just one.
//
// LIMITATION (same one flagged in planning): this is in-memory and local
// to one Node process. Running more than one server instance means each
// instance only knows about its own sockets. Scaling past one instance
// needs a shared store (e.g. Redis) for presence, same as for Socket.IO's
// own broadcast adapter.
const roomPresence = new Map();

function addToRoom(roomId, userId, username, socketId) {
  if (!roomPresence.has(roomId)) roomPresence.set(roomId, new Map());
  const members = roomPresence.get(roomId);

  if (!members.has(userId)) {
    members.set(userId, { username, socketIds: new Set() });
  }
  members.get(userId).socketIds.add(socketId);
}

// Returns true if the user has now fully left the room (no sockets left)
function removeFromRoom(roomId, userId, socketId) {
  const members = roomPresence.get(roomId);
  if (!members || !members.has(userId)) return false;

  const entry = members.get(userId);
  entry.socketIds.delete(socketId);

  if (entry.socketIds.size === 0) {
    members.delete(userId);
    if (members.size === 0) roomPresence.delete(roomId);
    return true;
  }
  return false;
}

function listOnline(roomId) {
  const members = roomPresence.get(roomId);
  if (!members) return [];
  return Array.from(members.entries()).map(([userId, data]) => ({
    userId,
    username: data.username,
  }));
}

function registerPresenceHandlers(io, socket) {
  // Track which rooms THIS socket has joined, so disconnect can clean up
  // without needing to know every room up front.
  const joinedRooms = new Set();

  socket.on('room:join', async ({ roomId }) => {
    // Re-verify membership here too - this handler is independent of
    // chatHandlers.js's own room:join listener; both run on the same event.
    const room = await getRoomIfMember(roomId, socket.user.id);
    if (!room) return; // chatHandlers.js already sends the ok:false callback

    addToRoom(roomId, socket.user.id, socket.user.username, socket.id);
    joinedRooms.add(roomId);

    socket.to(roomId).emit('presence:update', {
      roomId,
      online: listOnline(roomId),
    });

    // NOTE: we deliberately do NOT use the `callback` ack here. Both this
    // handler and chatHandlers.js's room:join listener fire on the same
    // event, and Socket.IO only delivers the FIRST callback() call to the
    // client - a second call is silently dropped. So the joining socket
    // gets its initial state via its own dedicated event instead.
    socket.emit('presence:init', { roomId, online: listOnline(roomId) });
  });

  socket.on('room:leave', ({ roomId }) => {
    const fullyLeft = removeFromRoom(roomId, socket.user.id, socket.id);
    joinedRooms.delete(roomId);
    if (fullyLeft) {
      socket.to(roomId).emit('presence:update', {
        roomId,
        online: listOnline(roomId),
      });
    }
  });

  socket.on('disconnect', () => {
    for (const roomId of joinedRooms) {
      const fullyLeft = removeFromRoom(roomId, socket.user.id, socket.id);
      if (fullyLeft) {
        socket.to(roomId).emit('presence:update', {
          roomId,
          online: listOnline(roomId),
        });
      }
    }
  });
}

module.exports = { registerPresenceHandlers, listOnline };