const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../validators/validate');
const { monthlyReportQuerySchema } = require('../validators/schemas');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.MANAGER));

router.get('/monthly', validate(monthlyReportQuerySchema, 'query'), reportController.monthlyReport);

module.exports = router;
