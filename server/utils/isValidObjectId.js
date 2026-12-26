const mongoose = require('mongoose');

// Socket handlers take roomId/messageId straight from client input with no
// Zod layer in front of them (that only exists on the REST side), so we
// validate the ID shape explicitly before passing it to Mongoose - a
// malformed string would otherwise throw a CastError that our generic
// try/catch blocks can't distinguish from a real server error.
function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

module.exports = isValidObjectId;