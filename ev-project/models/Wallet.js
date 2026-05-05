const mongoose = require('mongoose');

const walletTransactionSchema = new mongoose.Schema(
  {
    type: { type: String, required: true }, // topup | booking_debit | booking_refund | reserve_add | reserve_release
    amount: { type: Number, required: true, min: 0 },
    note: { type: String, default: '' },
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' }
  },
  { _id: false, timestamps: true }
);

const walletSchema = new mongoose.Schema(
  {
    user_name: { type: String, required: true, unique: true, index: true },
    balance: { type: Number, default: 0, min: 0 },
    emergency_reserve: { type: Number, default: 0, min: 0 },
    transactions: [walletTransactionSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Wallet', walletSchema);
