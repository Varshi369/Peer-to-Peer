const express = require('express');
const router = express.Router();
const { bookSlot, getBookings, cancelBooking } = require('../controllers/bookingController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/', protect, bookSlot);
router.get('/', protect, getBookings);
router.delete('/:id', protect, cancelBooking);

module.exports = router;
