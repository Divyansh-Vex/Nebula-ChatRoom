const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Not required at the schema level anymore - a message can be an
    // image with no caption. The "must have content OR imageUrl" rule is
    // enforced in the socket handler, where we also validate imageUrl's
    // shape, since that check needs to consider both fields together.
    content: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    imageUrl: {
      type: String,
      default: null,
    },
    editedAt: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null, // soft delete - keeps the row for audit/history
    },
  },
  { timestamps: true }
);

// This is the index that makes "load this room's history, newest first,
// paged by cursor" fast. Everything in Step 4 (history endpoint) and the
// socket handlers in this step rely on it.
messageSchema.index({ roomId: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);