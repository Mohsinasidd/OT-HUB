const express = require('express');
const signupController = require('../controllers/signupController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../validators/validate');
const { decisionSchema } = require('../validators/schemas');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.patch(
  '/:id/decision',
  authorize(ROLES.MANAGER),
  validate(decisionSchema),
  signupController.decideSignup
);
router.delete('/:id', authorize(ROLES.EMPLOYEE), signupController.withdrawSignup);

module.exports = router;
