const express = require('express');
const slotController = require('../controllers/slotController');
const signupController = require('../controllers/signupController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../validators/validate');
const { createSlotSchema, updateSlotSchema } = require('../validators/schemas');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router.post('/', authorize(ROLES.MANAGER), validate(createSlotSchema), slotController.createSlot);
router.get('/', slotController.listSlots);
router.get('/:id', slotController.getSlot);
router.patch('/:id', authorize(ROLES.MANAGER), validate(updateSlotSchema), slotController.updateSlot);
router.post('/:id/cancel', authorize(ROLES.MANAGER), slotController.cancelSlot);

router.post('/:id/signups', authorize(ROLES.EMPLOYEE), signupController.createSignup);
router.get('/:id/signups', authorize(ROLES.MANAGER), signupController.listSignupsForSlot);

module.exports = router;
