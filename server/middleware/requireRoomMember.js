const Room = require('../models/Room');
const AppError = require('../utils/AppError');

// Loads the room from :id (or a custom param name) and ensures the
// authenticated user is a member. Attaches the loaded room as req.room
// so downstream handlers don't have to fetch it again.
function requireRoomMember(paramName = 'id') {
  return async (req, res, next) => {
    try {
      const room = await Room.findById(req.params[paramName]);
      if (!room) return next(new AppError('Room not found', 404));

      if (!room.isMember(req.user.id)) {
        return next(new AppError('You are not a member of this room', 403));
      }

      req.room = room;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = requireRoomMember;
