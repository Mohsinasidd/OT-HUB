const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
};

const DEPARTMENTS = ['Machining', 'Assembly', 'Quality', 'Dispatch'];

const SLOT_STATUS = {
  OPEN: 'open',
  FILLED: 'filled',
  CANCELLED: 'cancelled',
};

const SIGNUP_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
};

const IST_OFFSET_MINUTES = 5 * 60 + 30;

module.exports = {
  ROLES,
  DEPARTMENTS,
  SLOT_STATUS,
  SIGNUP_STATUS,
  IST_OFFSET_MINUTES,
};
