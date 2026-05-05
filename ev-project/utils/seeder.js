const Charger = require('../models/Charger');

const seedData = async () => {
  try {
    const count = await Charger.countDocuments();
    if (count === 0) {
      console.log('No chargers found. Seeding sample data...');
      const sampleChargers = [
        {
          owner_name: 'Alice',
          latitude: 12.9716,
          longitude: 77.5946,
          voltage: 230,
          current: 16,
          price_per_unit: 8,
          location: { type: 'Point', coordinates: [77.5946, 12.9716] },
          available_slots: [{ start: '08:00', end: '20:00' }]
        },
        {
          owner_name: 'Bob',
          latitude: 13.0000,
          longitude: 77.6000,
          voltage: 240,
          current: 32,
          price_per_unit: 10,
          location: { type: 'Point', coordinates: [77.6000, 13.0000] },
          available_slots: [{ start: '09:00', end: '18:00' }]
        }
      ];
      await Charger.insertMany(sampleChargers);
      console.log('Sample data seeded successfully.');
    } else {
      console.log(`Database already has ${count} chargers. Skipping seed.`);
    }
  } catch (error) {
    console.error('Error seeding data:', error);
  }
};

module.exports = seedData;
