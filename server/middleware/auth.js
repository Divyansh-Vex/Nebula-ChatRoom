const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/jwt');

// Protects REST routes. Expects: Authorization: Bearer <token>
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return next(new AppError('Not authenticated', 401));
  }

  try {
    const payload = verifyToken(token);
    req.user = payload; // { id, username }
    next();
  } catch (err) {
    return next(new AppError('Invalid or expired token', 401));
  }
}

module.exports = requireAuth;
