const crypto = require('crypto');

// Excludes visually ambiguous characters (0/O, 1/I/L) since this code will
// be read aloud, typed by hand, or copy-pasted from a chat message.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

function generateInviteCode() {
  let code = '';
  const bytes = crypto.randomBytes(CODE_LENGTH);
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

module.exports = generateInviteCode;