const express = require('express');
const router = express.Router();
const { registerCharger, getChargers, searchChargers } = require('../controllers/chargerController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/', protect, registerCharger);
router.get('/', getChargers);
router.get('/search', searchChargers);

module.exports = router;
