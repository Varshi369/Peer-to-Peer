const jwt = require('jsonwebtoken');

// @desc    Get a dummy token for testing
// @route   GET /api/auth/token
// @access  Public
const getToken = (req, res) => {
  const payload = { id: 'user123', name: 'Test User' };
  const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret123', { expiresIn: '1d' });
  res.json({ token });
};

module.exports = { getToken };
