const Booking = require('../models/Booking');
const Charger = require('../models/Charger');
const Wallet = require('../models/Wallet');
const Joi = require('joi');

// Validation schema for booking
const bookingSchema = Joi.object({
  charger_id: Joi.string().required(),
  user_name: Joi.string().required(),
  start_time: Joi.date().required(),
  end_time: Joi.date().greater(Joi.ref('start_time')).required(),
  use_wallet: Joi.boolean().optional(),
  use_emergency_fund: Joi.boolean().optional()
});

// @desc    Book a slot for a charger
// @route   POST /api/bookings
// @access  Protected
const bookSlot = async (req, res, next) => {
  try {
    const { error } = bookingSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { charger_id, user_name, start_time, end_time, use_wallet = false, use_emergency_fund = false } = req.body;
    
    const charger = await Charger.findById(charger_id);
    if (!charger) return res.status(404).json({ error: 'Charger not found' });

    const reqStart = new Date(start_time);
    const reqEnd = new Date(end_time);
    const now = new Date();

    if (reqStart < now) {
      return res.status(400).json({ error: 'Start time must be in the future' });
    }

    const duration = (reqEnd - reqStart) / (1000 * 60 * 60);
    if (duration < 0.5 || duration > 24) {
      return res.status(400).json({ error: 'Booking duration must be between 30 minutes and 24 hours' });
    }

    // 1. Prevent overlapping bookings
    const overlappingBooking = await Booking.findOne({
      charger_id,
      $or: [
        { start_time: { $lt: reqEnd }, end_time: { $gt: reqStart } }
      ]
    });

    if (overlappingBooking) {
      return res.status(409).json({ error: 'Time slot already booked' });
    }

    // 2. Dynamic Pricing Logic
    // 8 AM to 8 PM -> 1.5x, else 1.0x
    const startHour = reqStart.getHours(); // Local hour
    const isPeakTime = startHour >= 8 && startHour < 20;
    const timeFactor = isPeakTime ? 1.5 : 1.0;

    const totalPrice = charger.price_per_unit * duration * timeFactor;
    let paymentSource = 'direct';
    let amountPaidFromWallet = 0;

    if (use_wallet) {
      const wallet = await Wallet.findOne({ user_name });
      if (!wallet) return res.status(400).json({ error: 'Wallet not found. Please top up first.' });

      if (wallet.balance >= totalPrice) {
        wallet.balance -= totalPrice;
        paymentSource = 'wallet';
      } else if (use_emergency_fund && wallet.balance + wallet.emergency_reserve >= totalPrice) {
        const remainingAfterBalance = totalPrice - wallet.balance;
        wallet.balance = 0;
        wallet.emergency_reserve -= remainingAfterBalance;
        paymentSource = 'wallet_emergency';
      } else {
        return res.status(400).json({ error: 'Insufficient wallet funds for this booking.' });
      }

      amountPaidFromWallet = totalPrice;
      wallet.transactions.push({
        type: 'booking_debit',
        amount: totalPrice,
        note: `Booking payment for charger ${charger_id}`
      });
      await wallet.save();
    }

    const booking = new Booking({
      charger_id,
      user_name,
      start_time,
      end_time,
      total_price: totalPrice,
      payment_source: paymentSource,
      amount_paid_from_wallet: amountPaidFromWallet
    });

    await booking.save();

    // Add to charger's booked slots without rewriting the entire document.
    // Also self-heal legacy chargers that may have an invalid GeoJSON shape.
    const chargerUpdate = {
      $push: { booked_slots: { start: start_time, end: end_time } }
    };
    const hasValidCoords =
      Array.isArray(charger.location?.coordinates) &&
      charger.location.coordinates.length === 2;

    if (!hasValidCoords) {
      chargerUpdate.$set = {
        location: {
          type: 'Point',
          coordinates: [charger.longitude, charger.latitude]
        }
      };
    }

    await Charger.updateOne({ _id: charger_id }, chargerUpdate);

    res.status(201).json(booking);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all bookings
// @route   GET /api/bookings
// @access  Protected
const getBookings = async (req, res, next) => {
  try {
    const { status = 'all' } = req.query;
    const now = new Date();

    const query = {};
    if (status === 'upcoming') query.start_time = { $gte: now };
    if (status === 'past') query.end_time = { $lt: now };

    const bookings = await Booking.find(query)
      .populate('charger_id', 'owner_name voltage current price_per_unit')
      .sort({ start_time: 1 })
      .lean();

    res.json(bookings);
  } catch (err) {
    next(err);
  }
};

// @desc    Cancel booking
// @route   DELETE /api/bookings/:id
// @access  Protected
const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    if (new Date(booking.start_time) <= new Date()) {
      return res.status(400).json({ error: 'Started or past bookings cannot be cancelled' });
    }

    await Booking.deleteOne({ _id: booking._id });

    if (booking.amount_paid_from_wallet > 0) {
      const wallet = await Wallet.findOne({ user_name: booking.user_name });
      if (wallet) {
        if (booking.payment_source === 'wallet_emergency') {
          wallet.emergency_reserve += booking.amount_paid_from_wallet;
        } else {
          wallet.balance += booking.amount_paid_from_wallet;
        }
        wallet.transactions.push({
          type: 'booking_refund',
          amount: booking.amount_paid_from_wallet,
          note: `Refund for cancelled booking ${booking._id}`,
          booking_id: booking._id
        });
        await wallet.save();
      }
    }

    await Charger.updateOne(
      { _id: booking.charger_id },
      {
        $pull: {
          booked_slots: {
            start: booking.start_time.toISOString(),
            end: booking.end_time.toISOString()
          }
        }
      }
    );

    res.json({ message: 'Booking cancelled successfully' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookSlot,
  getBookings,
  cancelBooking
};
