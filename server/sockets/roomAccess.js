const Room = require('../models/Room');
const isValidObjectId = require('../utils/isValidObjectId');

// Returns the room if it exists AND the user is a member, otherwise null.
// Every socket handler that touches a room must call this first - this is
// the socket equivalent of Day 2's requireRoomMember Express middleware.
//
// Validating the id shape HERE (not just in chatHandlers.js) means every
// caller - typingHandlers.js, presenceHandlers.js, chatHandlers.js - gets
// the same protection against a malformed roomId throwing a CastError,
// without each of them needing to remember to check it themselves.
async function getRoomIfMember(roomId, userId) {
  if (!isValidObjectId(roomId)) return null;
  const room = await Room.findById(roomId);
  if (!room) return null;
  if (!room.isMember(userId)) return null;
  return room;
}

module.exports = { getRoomIfMember };