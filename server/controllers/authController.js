const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/jwt');

// POST /api/auth/register
async function register(req, res, next) {
  try {
    const { username, email, password } = req.body;

    const existing = await User.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      const field = existing.email === email ? 'email' : 'username';
      return next(new AppError(`That ${field} is already in use`, 409));
    }

    const user = await User.create({ username, email, password });
    const token = signToken(user);

    res.status(201).json({ success: true, token, user });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    // Explicitly select password since the schema excludes it by default
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email or password', 401));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid email or password', 401));
    }

    const token = signToken(user);
    res.json({ success: true, token, user });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me  (requires auth middleware)
async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('User not found', 404));
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, me };
