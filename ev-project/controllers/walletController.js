const Joi = require('joi');
const Wallet = require('../models/Wallet');

const amountSchema = Joi.object({
  user_name: Joi.string().trim().min(2).required(),
  amount: Joi.number().positive().required()
});

const getWallet = async (req, res, next) => {
  try {
    const { user_name } = req.params;
    let wallet = await Wallet.findOne({ user_name }).lean();

    if (!wallet) {
      wallet = await Wallet.create({ user_name, balance: 0, emergency_reserve: 0, transactions: [] });
      wallet = wallet.toObject();
    }

    res.json(wallet);
  } catch (err) {
    next(err);
  }
};

const topupWallet = async (req, res, next) => {
  try {
    const { error } = amountSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { user_name, amount } = req.body;
    const wallet = await Wallet.findOneAndUpdate(
      { user_name },
      {
        $inc: { balance: amount },
        $push: { transactions: { type: 'topup', amount, note: 'Wallet top-up' } }
      },
      { new: true, upsert: true }
    );

    res.json(wallet);
  } catch (err) {
    next(err);
  }
};

const moveToEmergencyReserve = async (req, res, next) => {
  try {
    const { error } = amountSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { user_name, amount } = req.body;
    const wallet = await Wallet.findOne({ user_name });
    if (!wallet) return res.status(404).json({ error: 'Wallet not found' });
    if (wallet.balance < amount) return res.status(400).json({ error: 'Insufficient wallet balance' });

    wallet.balance -= amount;
    wallet.emergency_reserve += amount;
    wallet.transactions.push({ type: 'reserve_add', amount, note: 'Moved to emergency reserve' });
    await wallet.save();

    res.json(wallet);
  } catch (err) {
    next(err);
  }
};

const releaseFromEmergencyReserve = async (req, res, next) => {
  try {
    const { error } = amountSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { user_name, amount } = req.body;
    const wallet = await Wallet.findOne({ user_name });
    if (!wallet) return res.status(404).json({ error: 'Wallet not found' });
    if (wallet.emergency_reserve < amount) return res.status(400).json({ error: 'Insufficient emergency reserve' });

    wallet.emergency_reserve -= amount;
    wallet.balance += amount;
    wallet.transactions.push({ type: 'reserve_release', amount, note: 'Released from emergency reserve' });
    await wallet.save();

    res.json(wallet);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getWallet,
  topupWallet,
  moveToEmergencyReserve,
  releaseFromEmergencyReserve
};
