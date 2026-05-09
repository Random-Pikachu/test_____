const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = 'split-trip-secret';
const JWT_EXPIRES_IN = '7d';

function sendError(res, error) {
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: Object.values(error.errors).map((item) => item.message).join(', '),
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A record with this unique value already exists',
    });
  }

  console.error(error);
  return res.status(500).json({ success: false, message: 'Internal server error' });
}

function signToken(userId) {
  return jwt.sign({ id: userId }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

async function signup(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const user = await User.create({ name, email, password });
    const token = signToken(user._id);

    return res.status(201).json({
      success: true,
      message: 'Signup successful',
      token,
      user,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = signToken(user._id);

    return res.json({
      success: true,
      message: 'Login successful',
      token,
      user,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

async function getProfile(req, res) {
  return res.json({ success: true, user: req.user });
}

module.exports = {
  signup,
  login,
  getProfile,
};
