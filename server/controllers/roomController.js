const Room = require('../models/Room');
const Message = require('../models/Message');
const AppError = require('../utils/AppError');
const generateInviteCode = require('../utils/generateInviteCode');
// POST /api/rooms
// Creates a room. The creator is automatically added as a member.
async function createRoom(req, res, next) {
  try {
    const { name, description, isPrivate } = req.body;

    const roomData = {
      name,
      description,
      isPrivate,
      createdBy: req.user.id,
      members: [req.user.id],
    };

    let room;
    if (isPrivate) {
      // Collision odds are astronomically low (32^8 possibilities), but a
      // unique index with no retry would turn that rare case into a 500
      // instead of a clean retry, so we guard for it anyway.
      const MAX_ATTEMPTS = 5;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          room = await Room.create({ ...roomData, inviteCode: generateInviteCode() });
          break;
        } catch (err) {
          const isDuplicateCode = err.code === 11000 && err.keyPattern?.inviteCode;
          if (!isDuplicateCode || attempt === MAX_ATTEMPTS) throw err;
          // otherwise loop and try a fresh code
        }
      }
    } else {
      room = await Room.create(roomData);
    }

    res.status(201).json({ success: true, room });
  } catch (err) {
    next(err);
  }
}

// GET /api/rooms?page=1&limit=10
// Lists rooms visible to the current user: all public rooms,
// plus any private rooms they're already a member of.
async function listRooms(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const skip = (page - 1) * limit;

    const filter = {
      $or: [{ isPrivate: false }, { members: req.user.id }],
    };

    const [rooms, total] = await Promise.all([
      Room.find(filter)
        .select('name description isPrivate createdBy members createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'username avatarUrl'),
      Room.countDocuments(filter),
    ]);

    // Don't leak the full member list to non-members; just the count.
    const shaped = rooms.map((r) => ({
      _id: r._id,
      name: r.name,
      description: r.description,
      isPrivate: r.isPrivate,
      createdBy: r.createdBy,
      memberCount: r.members.length,
      isMember: r.isMember(req.user.id),
      createdAt: r.createdAt,
    }));

    res.json({
      success: true,
      rooms: shaped,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/rooms/:id
// Returns full room details, including the member list.
// Private rooms are only visible to members.
async function getRoom(req, res, next) {
  try {
    const room = await Room.findById(req.params.id).populate(
      'members',
      'username avatarUrl'
    );

    if (!room) return next(new AppError('Room not found', 404));

    if (room.isPrivate && !room.isMember(req.user.id)) {
      return next(new AppError('You do not have access to this room', 403));
    }

    res.json({ success: true, room });
  } catch (err) {
    next(err);
  }
}

// POST /api/rooms/:id/join
// Lets a user join a public room. Private rooms require an invite,
// which is not implemented yet (left as a Day-3+ extension).
async function joinRoom(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return next(new AppError('Room not found', 404));

    if (room.isPrivate) {
      return next(
        new AppError('This room is private and requires an invite', 403)
      );
    }

    if (room.isMember(req.user.id)) {
      return res.json({ success: true, message: 'Already a member', room });
    }

    room.members.push(req.user.id);
    await room.save();

    res.json({ success: true, message: 'Joined room', room });
  } catch (err) {
    next(err);
  }
}
// POST /api/rooms/join-by-code
// Lets a user join a PRIVATE room using its invite code. This is the
// private-room counterpart to joinRoom (which only works for public rooms).
async function joinRoomByCode(req, res, next) {
  try {
    const { code } = req.body;

    // Codes are generated uppercase; normalize input so a user who types
    // lowercase, or copy-pastes with stray whitespace, still works.
    const normalizedCode = code.trim().toUpperCase();

    const room = await Room.findOne({ inviteCode: normalizedCode });
    if (!room) {
      return next(new AppError('Invalid invite code', 404));
    }

    if (room.isMember(req.user.id)) {
      return res.json({ success: true, message: 'Already a member', room });
    }

    room.members.push(req.user.id);
    await room.save();

    res.json({ success: true, message: 'Joined room', room });
  } catch (err) {
    next(err);
  }
}


// POST /api/rooms/:id/invite
// Owner only. Creates an invite code for a private room that has none (for
// example, rooms made before invite codes existed) or replaces the current
// one. Replacing invalidates the old code, but existing members stay in.
async function regenerateInviteCode(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return next(new AppError('Room not found', 404));
    if (room.createdBy.toString() !== req.user.id) {
      return next(new AppError('Only the room owner can change the invite code', 403));
    }
    if (!room.isPrivate) {
      return next(new AppError('Only private rooms have invite codes', 400));
    }

    const MAX_ATTEMPTS = 5;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        room.inviteCode = generateInviteCode();
        await room.save();
        break;
      } catch (err) {
        const isDuplicateCode = err.code === 11000 && err.keyPattern?.inviteCode;
        if (!isDuplicateCode || attempt === MAX_ATTEMPTS) throw err;
      }
    }

    res.json({ success: true, inviteCode: room.inviteCode });
  } catch (err) {
    next(err);
  }
}

// POST /api/rooms/:id/leave
// A member simply leaves. If the HOST leaves, ownership passes to the member
// who has been in the room longest; if nobody else is left, the room is deleted.
async function leaveRoom(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return next(new AppError('Room not found', 404));
    if (!room.isMember(req.user.id)) return next(new AppError('You are not a member of this room', 400));

    const isOwner = room.createdBy.toString() === req.user.id;
    const others = room.members.filter((m) => m.toString() !== req.user.id);

    if (isOwner && others.length === 0) {
      await destroyRoom(req, room);
      return res.json({ success: true, message: 'Room deleted', deleted: true });
    }

    room.members = others;
    if (isOwner) room.createdBy = others[0];
    await room.save();

    res.json({
      success: true,
      message: 'Left room',
      ...(isOwner ? { newOwner: others[0].toString() } : {}),
    });
  } catch (err) {
    next(err);
  }
}

// Removes the room and its messages, and tells anyone currently inside it.
async function destroyRoom(req, room) {
  const roomId = room._id.toString();
  await Message.deleteMany({ roomId: room._id });
  await Room.deleteOne({ _id: room._id });
  const io = req.app.get('io');
  if (io) {
    io.to(roomId).emit('room:deleted', { roomId, name: room.name });
    io.in(roomId).socketsLeave(roomId);
  }
}

// DELETE /api/rooms/:id   (host only)
async function deleteRoom(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return next(new AppError('Room not found', 404));
    if (room.createdBy.toString() !== req.user.id) {
      return next(new AppError('Only the room owner can delete the room', 403));
    }
    await destroyRoom(req, room);
    res.json({ success: true, message: 'Room deleted' });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/rooms/:id/members/:userId   (host only)
// Removes someone from the room and drops their live sockets out of it.
async function removeMember(req, res, next) {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return next(new AppError('Room not found', 404));
    if (room.createdBy.toString() !== req.user.id) {
      return next(new AppError('Only the room owner can remove members', 403));
    }
    const target = req.params.userId;
    if (target === req.user.id) {
      return next(new AppError('You cannot remove yourself. Leave the room instead.', 400));
    }
    if (!room.isMember(target)) return next(new AppError('That person is not in this room', 404));

    room.members = room.members.filter((m) => m.toString() !== target);
    await room.save();

    const io = req.app.get('io');
    if (io) {
      const roomId = room._id.toString();
      const sockets = await io.in(roomId).fetchSockets();
      for (const s of sockets) {
        if (s.user?.id === target) {
          s.emit('room:removed', { roomId, name: room.name });
          s.leave(roomId);
        }
      }
    }
    res.json({ success: true, message: 'Member removed' });
  } catch (err) {
    next(err);
  }
}

module.exports = { createRoom, listRooms, getRoom, joinRoom, joinRoomByCode, leaveRoom, regenerateInviteCode, deleteRoom, removeMember };