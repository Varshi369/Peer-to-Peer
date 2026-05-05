const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  charger_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Charger', required: true },
  user_name: { type: String, required: true },
  start_time: { type: Date, required: true },
  end_time: { type: Date, required: true },
  total_price: { type: Number, required: true },
  payment_source: { type: String, enum: ['direct', 'wallet', 'wallet_emergency'], default: 'direct' },
  amount_paid_from_wallet: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Booking', bookingSchema);
