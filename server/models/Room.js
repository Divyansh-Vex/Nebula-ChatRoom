const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Room name is required'],
      trim: true,
      minlength: 3,
      maxlength: 50,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
       isPrivate: {
      type: Boolean,
      default: false,
    },
    // Only set for private rooms. `sparse: true` lets the unique index
    // ignore the many documents where this is null (all public rooms),
    // rather than treating every one of those nulls as a duplicate.
    inviteCode: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  { timestamps: true }
);

// Fast lookups for "rooms I'm a member of" and public room listing
roomSchema.index({ members: 1 });
roomSchema.index({ isPrivate: 1, createdAt: -1 });

// Helper used across controllers/sockets to check membership
roomSchema.methods.isMember = function (userId) {
  // getRoom populates `members` with full user documents, and toString() on a
  // populated document is NOT its id, so read _id when it is there.
  return this.members.some((m) => (m._id || m).toString() === userId.toString());
};

module.exports = mongoose.model('Room', roomSchema);