const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  getWallet,
  topupWallet,
  moveToEmergencyReserve,
  releaseFromEmergencyReserve
} = require('../controllers/walletController');

router.get('/:user_name', protect, getWallet);
router.post('/topup', protect, topupWallet);
router.post('/reserve', protect, moveToEmergencyReserve);
router.post('/release', protect, releaseFromEmergencyReserve);

module.exports = router;
