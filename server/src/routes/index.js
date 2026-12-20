const express = require('express');
const authRoutes = require('./auth.routes');
const equipmentRoutes = require('./equipment.routes');
const bookingRoutes = require('./booking.routes');
const transactionRoutes = require('./transaction.routes');
const inspectionRoutes = require('./inspection.routes');
const notificationRoutes = require('./notification.routes');
const dashboardRoutes = require('./dashboard.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/equipment', equipmentRoutes);
router.use('/bookings', bookingRoutes);
router.use('/transactions', transactionRoutes);
router.use('/inspections', inspectionRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;
