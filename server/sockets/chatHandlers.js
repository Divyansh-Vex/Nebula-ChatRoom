const Message = require('../models/Message');
const { getRoomIfMember } = require('./roomAccess');
const createRateLimiter = require('./rateLimiter');
const isValidObjectId = require('../utils/isValidObjectId');
const isCloudinaryUrl = require('../utils/isCloudinaryUrl');

// Max message length enforced here too (not just in REST), since sockets
// bypass the Express/Zod validation layer entirely.
const MAX_MESSAGE_LENGTH = 2000;

// Shared across all connections on this process - 5 messages per 3
// seconds per socket. Keyed by socket.id so one misbehaving tab doesn't
// affect the same user's other tabs/devices.
const messageLimiter = createRateLimiter(5, 3000);

function registerChatHandlers(io, socket) {
  // --- room:join ---
  // Client asks to receive events for a room it's already a DB member of.
  // This does NOT add membership - that's still done via the REST
  // POST /api/rooms/:id/join from Day 2. This just subscribes the socket.
  socket.on('room:join', async ({ roomId }, callback) => {
    try {
      if (!isValidObjectId(roomId)) {
        return callback?.({ ok: false, error: 'Invalid roomId' });
      }
      const room = await getRoomIfMember(roomId, socket.user.id);
      if (!room) {
        return callback?.({ ok: false, error: 'Not a member of this room' });
      }

      socket.join(roomId);
      callback?.({ ok: true });

      // Let others in the room know someone joined (useful for presence later)
      socket.to(roomId).emit('room:userJoined', {
        userId: socket.user.id,
        username: socket.user.username,
      });
    } catch (err) {
      callback?.({ ok: false, error: 'Server error joining room' });
    }
  });

  // --- room:leave ---
  socket.on('room:leave', ({ roomId }, callback) => {
    socket.leave(roomId);
    socket.to(roomId).emit('room:userLeft', {
      userId: socket.user.id,
      username: socket.user.username,
    });
    callback?.({ ok: true });
  });

  // --- message:send ---
  // Persists the message, then broadcasts it to everyone in the room
  // (including the sender, so all clients render from one source of truth).
  // `content` is now optional - a message can be an image with no
  // caption, text with no image, or both. It can't be neither.
  socket.on('message:send', async ({ roomId, content, imageUrl }, callback) => {
    try {
      if (!messageLimiter.allow(socket.id)) {
        return callback?.({ ok: false, error: 'You are sending messages too fast. Slow down.' });
      }
      if (!isValidObjectId(roomId)) {
        return callback?.({ ok: false, error: 'A valid roomId is required' });
      }

      const hasContent = typeof content === 'string' && content.trim().length > 0;
      const hasImage = imageUrl !== undefined && imageUrl !== null;

      if (!hasContent && !hasImage) {
        return callback?.({ ok: false, error: 'Message must have content, an image, or both' });
      }
      if (hasContent && content.length > MAX_MESSAGE_LENGTH) {
        return callback?.({ ok: false, error: 'Message too long' });
      }
      // Reject anything that isn't actually a URL on OUR Cloudinary cloud -
      // see isCloudinaryUrl.js for why this matters (not just "is it a URL").
      if (hasImage && !isCloudinaryUrl(imageUrl)) {
        return callback?.({ ok: false, error: 'Invalid image URL' });
      }

      // Re-check membership on every send - do not trust that the socket
      // previously ran room:join successfully, or that the client is honest.
      const room = await getRoomIfMember(roomId, socket.user.id);
      if (!room) {
        return callback?.({ ok: false, error: 'Not a member of this room' });
      }

      const message = await Message.create({
        roomId,
        senderId: socket.user.id,
        content: hasContent ? content.trim() : '',
        imageUrl: hasImage ? imageUrl : null,
      });

      const payload = {
        _id: message._id,
        roomId,
        senderId: socket.user.id,
        senderUsername: socket.user.username,
        content: message.content,
        imageUrl: message.imageUrl,
        createdAt: message.createdAt,
      };

      io.to(roomId).emit('message:new', payload);
      callback?.({ ok: true, message: payload });
    } catch (err) {
      callback?.({ ok: false, error: 'Server error sending message' });
    }
  });

  // --- message:edit ---
  // Only the original sender can edit. We check senderId ownership before
  // allowing it, the same pattern as the REST ownership checks from Day 2.
  socket.on('message:edit', async ({ messageId, content }, callback) => {
    try {
      if (!isValidObjectId(messageId)) {
        return callback?.({ ok: false, error: 'Invalid messageId' });
      }
      if (typeof content !== 'string' || !content.trim()) {
        return callback?.({ ok: false, error: 'content is required' });
      }
      if (content.length > MAX_MESSAGE_LENGTH) {
        return callback?.({ ok: false, error: 'Message too long' });
      }

      const message = await Message.findById(messageId);
      if (!message || message.deletedAt) {
        return callback?.({ ok: false, error: 'Message not found' });
      }
      if (message.senderId.toString() !== socket.user.id) {
        return callback?.({ ok: false, error: 'You can only edit your own messages' });
      }

      message.content = content.trim();
      message.editedAt = new Date();
      await message.save();

      const payload = {
        _id: message._id,
        roomId: message.roomId,
        content: message.content,
        editedAt: message.editedAt,
      };

      io.to(message.roomId.toString()).emit('message:updated', payload);
      callback?.({ ok: true, message: payload });
    } catch (err) {
      callback?.({ ok: false, error: 'Server error editing message' });
    }
  });

  // --- message:delete ---
  // Soft delete: we keep the row (deletedAt set) rather than removing it,
  // same reasoning as the Message model comment - audit trail and so
  // "this message was deleted" can still be rendered as a placeholder
  // instead of leaving a confusing gap in message IDs/order.
  socket.on('message:delete', async ({ messageId }, callback) => {
    try {
      if (!isValidObjectId(messageId)) {
        return callback?.({ ok: false, error: 'Invalid messageId' });
      }
      const message = await Message.findById(messageId);
      if (!message || message.deletedAt) {
        return callback?.({ ok: false, error: 'Message not found' });
      }
      if (message.senderId.toString() !== socket.user.id) {
        return callback?.({ ok: false, error: 'You can only delete your own messages' });
      }

      message.deletedAt = new Date();
      await message.save();

      const payload = { _id: message._id, roomId: message.roomId };

      io.to(message.roomId.toString()).emit('message:deleted', payload);
      callback?.({ ok: true });
    } catch (err) {
      callback?.({ ok: false, error: 'Server error deleting message' });
    }
  });

  // Free the rate limiter's memory for this socket once it's gone -
  // otherwise `hits` in rateLimiter.js grows forever as sockets churn.
  socket.on('disconnect', () => {
    messageLimiter.clear(socket.id);
  });
}

module.exports = registerChatHandlers;