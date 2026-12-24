const router = require('express').Router();
const { Notification } = require('../models');
const { protect } = require('../middleware/auth');

router.get('/', protect, async (req, res) => {
  const list = await Notification.find({ user: req.user.id }).sort('-createdAt').limit(10);
  res.json({ notifications: list.map((n) => ({ id: n._id, title: n.title, body: n.body })) });
});

module.exports = router;
