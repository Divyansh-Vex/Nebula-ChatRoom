const { z } = require('zod');

const createRoomSchema = z.object({
  name: z.string().trim().min(3).max(50),
  description: z.string().trim().max(300).optional().default(''),
  isPrivate: z.boolean().optional().default(false),
});

const joinByCodeSchema = z.object({
  code: z.string().trim().length(8, 'Invite code must be 8 characters'),
});

module.exports = { createRoomSchema, joinByCodeSchema };