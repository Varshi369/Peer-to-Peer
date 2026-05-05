const mongoose = require('mongoose');

const chargerSchema = new mongoose.Schema({
  owner_name: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  voltage: { type: Number, required: true },
  current: { type: Number, required: true },
  price_per_unit: { type: Number, required: true },
  available_slots: [{
    start: String,
    end: String
  }],
  booked_slots: [{
    start: String,
    end: String
  }],
  location: {
    type: { type: String, default: 'Point' },
    coordinates: { type: [Number], index: '2dsphere' } // [longitude, latitude]
  }
}, { timestamps: true });

chargerSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Charger', chargerSchema);
