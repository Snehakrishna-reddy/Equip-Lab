const equipmentService = require('../services/equipment.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.status(200).json(await equipmentService.list(req.validatedQuery));
});

const getById = asyncHandler(async (req, res) => {
  res.status(200).json({ equipment: await equipmentService.getById(req.params.id) });
});

const getByCode = asyncHandler(async (req, res) => {
  res.status(200).json({ equipment: await equipmentService.getByCode(req.params.equipmentCode) });
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json({ equipment: await equipmentService.create(req.body, req.user._id) });
});

const update = asyncHandler(async (req, res) => {
  res.status(200).json({
    equipment: await equipmentService.update(req.params.id, req.body, req.user._id),
  });
});

const history = asyncHandler(async (req, res) => {
  res.status(200).json(await equipmentService.history(req.params.id));
});

module.exports = { list, getById, getByCode, create, update, history };
