const express = require('express');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../validators/validate');
const { createUserSchema, updateOtCapSchema } = require('../validators/schemas');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.post('/', authorize(ROLES.ADMIN), validate(createUserSchema), userController.createUser);
router.get('/', authorize(ROLES.ADMIN, ROLES.MANAGER), userController.listUsers);
router.patch(
  '/:id/ot-cap',
  authorize(ROLES.ADMIN),
  validate(updateOtCapSchema),
  userController.updateOtCap
);

module.exports = router;
