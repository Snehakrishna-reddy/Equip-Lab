const transactionService = require('../services/transaction.service');
const asyncHandler = require('../utils/asyncHandler');

const checkout = asyncHandler(async (req, res) => {
  res.status(201).json({
    transaction: await transactionService.checkout(req.body, req.user._id),
  });
});

const returnEquipment = asyncHandler(async (req, res) => {
  res.status(200).json({
    transaction: await transactionService.returnEquipment(req.body, req.user._id),
  });
});

const listMine = asyncHandler(async (req, res) => {
  res.status(200).json({ transactions: await transactionService.listMine(req.user._id) });
});

const listActive = asyncHandler(async (req, res) => {
  res.status(200).json({ transactions: await transactionService.listActive() });
});

module.exports = { checkout, returnEquipment, listMine, listActive };
