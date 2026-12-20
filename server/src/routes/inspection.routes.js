const express = require('express');
const inspectionController = require('../controllers/inspection.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const { inspectionSchema } = require('../validators/inspection.validator');

const router = express.Router();

router.use(authenticate, authorize('incharge', 'admin'));
router.get('/pending', inspectionController.listPending);
router.post('/', validateRequest(inspectionSchema), inspectionController.submit);

module.exports = router;
