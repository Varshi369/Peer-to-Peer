const Charger = require('../models/Charger');
const Joi = require('joi');

// Validation schema for charger registration
const chargerSchema = Joi.object({
  owner_name: Joi.string().required(),
  latitude: Joi.number().required(),
  longitude: Joi.number().required(),
  voltage: Joi.number().required(),
  current: Joi.number().required(),
  price_per_unit: Joi.number().required(),
  available_slots: Joi.array().items(Joi.object({
    start: Joi.string().required(),
    end: Joi.string().required()
  }))
});

// @desc    Register a new charger
// @route   POST /api/chargers
// @access  Protected
const registerCharger = async (req, res, next) => {
  try {
    const { error } = chargerSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { latitude, longitude } = req.body;
    
    const charger = new Charger({
      ...req.body,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude] // GeoJSON format: [lng, lat]
      }
    });

    await charger.save();
    res.status(201).json(charger);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all chargers (with pagination)
// @route   GET /api/chargers
// @access  Public
const getChargers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const minPrice = req.query.minPrice ? parseFloat(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? parseFloat(req.query.maxPrice) : null;
    const minVoltage = req.query.minVoltage ? parseFloat(req.query.minVoltage) : null;
    const sortBy = req.query.sortBy || 'createdAt_desc';

    const query = {};
    if (minPrice !== null || maxPrice !== null) {
      query.price_per_unit = {};
      if (minPrice !== null) query.price_per_unit.$gte = minPrice;
      if (maxPrice !== null) query.price_per_unit.$lte = maxPrice;
    }
    if (minVoltage !== null) query.voltage = { $gte: minVoltage };

    let sort = { createdAt: -1 };
    if (sortBy === 'price_asc') sort = { price_per_unit: 1 };
    if (sortBy === 'price_desc') sort = { price_per_unit: -1 };
    if (sortBy === 'voltage_desc') sort = { voltage: -1 };

    const chargers = await Charger.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Charger.countDocuments(query);

    res.json({
      chargers,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Search chargers near a location
// @route   GET /api/chargers/search
// @access  Public
const searchChargers = async (req, res, next) => {
  try {
    const { lat, lng, radius = 5000 } = req.query; // radius in meters

    if (!lat || !lng) {
      return res.status(400).json({ error: 'lat and lng are required' });
    }

    const chargers = await Charger.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: parseInt(radius)
        }
      }
    }).lean();

    res.json(chargers);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  registerCharger,
  getChargers,
  searchChargers
};
