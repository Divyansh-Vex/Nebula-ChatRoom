const express = require('express');
const {
  createRoom,
  listRooms,
  getRoom,
  joinRoom,
  joinRoomByCode,
  leaveRoom,
  regenerateInviteCode,
  deleteRoom,
  removeMember,
} = require('../controllers/roomController');
const { getMessages } = require('../controllers/messageController');
const requireAuth = require('../middleware/auth');
const requireRoomMember = require('../middleware/requireRoomMember');
const validate = require('../middleware/validate');
const { createRoomSchema, joinByCodeSchema } = require('../utils/validators/roomValidators');

const router = express.Router();

// All room routes require a logged-in user
router.use(requireAuth);

router.post('/', validate(createRoomSchema), createRoom);
router.get('/', listRooms);

// Registered BEFORE /:id so Express doesn't try to match "join-by-code"
// as a room id - not strictly required here since the methods/paths
// don't actually collide, but keeping it above /:id avoids this becoming
// a bug later if a GET /:id route pattern is ever added for this path.
router.post('/join-by-code', validate(joinByCodeSchema), joinRoomByCode);

router.get('/:id', getRoom);
router.post('/:id/join', joinRoom);
router.post('/:id/leave', leaveRoom);
router.post('/:id/invite', regenerateInviteCode);
router.delete('/:id', deleteRoom);
router.delete('/:id/members/:userId', removeMember);

// "Public" (from Day 2) means anyone can JOIN the room, not that anyone
// can read its backlog without joining first. requireRoomMember enforces
// that distinction: join via POST /:id/join, then history is available.
router.get('/:id/messages', requireRoomMember('id'), getMessages);

module.exports = router;