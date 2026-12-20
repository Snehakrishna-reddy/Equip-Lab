const express = require('express');
const transactionController = require('../controllers/transaction.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const { checkoutSchema, returnSchema } = require('../validators/transaction.validator');

const router = express.Router();

router.use(authenticate);
router.post('/checkout', authorize('student'), validateRequest(checkoutSchema), transactionController.checkout);
router.post('/return', authorize('student'), validateRequest(returnSchema), transactionController.returnEquipment);
router.get('/my', authorize('student'), transactionController.listMine);
router.get('/active', authorize('incharge', 'admin'), transactionController.listActive);

module.exports = router;
