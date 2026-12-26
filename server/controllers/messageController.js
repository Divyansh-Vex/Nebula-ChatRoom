const Message = require('../models/Message');
const AppError = require('../utils/AppError');

// GET /api/rooms/:id/messages?limit=20&before=<ISO timestamp>
//
// Cursor pagination, not page-number pagination: the client passes the
// createdAt of the OLDEST message it already has as `before`, and gets
// the next batch older than that. This stays correct even if new messages
// are inserted while the user is scrolling up through history, unlike
// page/skip pagination which can skip or repeat rows under writes.
//
// Requires requireRoomMember to have already run (see room.routes.js),
// so req.room is already loaded and membership already checked.
async function getMessages(req, res, next) {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const roomId = req.room._id;

    const filter = { roomId };

    if (req.query.before) {
      const beforeDate = new Date(req.query.before);
      if (isNaN(beforeDate.getTime())) {
        return next(new AppError('Invalid "before" timestamp', 400));
      }
      filter.createdAt = { $lt: beforeDate };
    }

    // Fetch newest-first (matches the index), one extra row so we can
    // tell the client whether there's more to load without a second query.
    const rows = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .populate('senderId', 'username avatarUrl');

    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    // Reverse to chronological order (oldest first) for easy rendering -
    // the client can just append this batch above what it already has.
    const messages = page.reverse().map((m) => ({
      _id: m._id,
      roomId: m.roomId,
      sender: m.deletedAt
        ? null
        : { _id: m.senderId._id, username: m.senderId.username, avatarUrl: m.senderId.avatarUrl },
      // Deleted messages keep their row (soft delete) but never expose
      // content OR the image to the client - only a flag so the UI can
      // render a "this message was deleted" placeholder in place.
      content: m.deletedAt ? null : m.content,
      imageUrl: m.deletedAt ? null : m.imageUrl,
      deleted: !!m.deletedAt,
      editedAt: m.editedAt,
      createdAt: m.createdAt,
    }));

    const nextCursor = hasMore ? page[0].createdAt.toISOString() : null;

    res.json({ success: true, messages, nextCursor, hasMore });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMessages };