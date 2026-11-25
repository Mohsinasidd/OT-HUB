const express = require('express');
const signupController = require('../controllers/signupController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate, authorize(ROLES.EMPLOYEE));

router.get('/signups', signupController.mySignups);
router.get('/weekly-summary', signupController.myWeeklySummary);

module.exports = router;
