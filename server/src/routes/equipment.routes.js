const express = require('express');
const equipmentController = require('../controllers/equipment.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const {
  createEquipmentSchema,
  updateEquipmentSchema,
  equipmentQuerySchema,
  idParamSchema,
  codeParamSchema,
} = require('../validators/equipment.validator');

const router = express.Router();

router.get('/', validateRequest(equipmentQuerySchema, 'query'), equipmentController.list);
router.get('/code/:equipmentCode', validateRequest(codeParamSchema, 'params'), equipmentController.getByCode);
router.get('/:id/history', validateRequest(idParamSchema, 'params'), equipmentController.history);
router.get('/:id', validateRequest(idParamSchema, 'params'), equipmentController.getById);
router.post(
  '/',
  authenticate,
  authorize('admin'),
  validateRequest(createEquipmentSchema),
  equipmentController.create,
);
router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateEquipmentSchema),
  equipmentController.update,
);

module.exports = router;
