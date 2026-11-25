const express = require('express');

const router = express.Router();

router.use('/auth', require('./authRoutes'));
router.use('/users', require('./userRoutes'));
router.use('/slots', require('./slotRoutes'));
router.use('/signups', require('./signupRoutes'));
router.use('/me', require('./meRoutes'));
router.use('/reports', require('./reportRoutes'));
router.use('/audit-logs', require('./auditRoutes'));

module.exports = router;
