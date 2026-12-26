const { verifyToken } = require('../utils/jwt');

// Runs once, during the handshake, before 'connection' fires.
// Client must connect with: io(url, { auth: { token: '<jwt>' } })
function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error('Unauthorized: no token provided'));
  }

  try {
    const payload = verifyToken(token); // { id, username, iat, exp }
    socket.user = payload;
    next();
  } catch (err) {
    next(new Error('Unauthorized: invalid or expired token'));
  }
}

module.exports = socketAuth;