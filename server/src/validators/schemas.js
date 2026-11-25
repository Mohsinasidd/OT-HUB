const { z } = require('zod');
const { ROLES, DEPARTMENTS } = require('../utils/constants');

const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const createUserSchema = z
  .object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
    role: z.enum([ROLES.ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE]),
    department: z.enum(DEPARTMENTS).optional(),
    weeklyOtCapHours: z.number().min(0).max(168).optional(),
  })
  .refine((data) => data.role === ROLES.ADMIN || !!data.department, {
    message: 'department is required for manager and employee roles',
    path: ['department'],
  });

const updateOtCapSchema = z.object({
  weeklyOtCapHours: z.number().min(0).max(168),
});

const createSlotSchema = z.object({
  title: z.string().min(2),
  date: z.string().regex(dateRegex, 'date must be in YYYY-MM-DD format'),
  startTime: z.string().regex(timeRegex, 'startTime must be in HH:mm format'),
  endTime: z.string().regex(timeRegex, 'endTime must be in HH:mm format'),
  headcountRequired: z.number().int().min(1).max(50),
});

const updateSlotSchema = z.object({
  title: z.string().min(2).optional(),
  date: z.string().regex(dateRegex).optional(),
  startTime: z.string().regex(timeRegex).optional(),
  endTime: z.string().regex(timeRegex).optional(),
  headcountRequired: z.number().int().min(1).max(50).optional(),
});

const decisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
});

const slotListQuerySchema = z.object({
  status: z.enum(['open', 'filled', 'cancelled']).optional(),
  from: z.string().regex(dateRegex).optional(),
  to: z.string().regex(dateRegex).optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

const monthlyReportQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'month must be in YYYY-MM format'),
});

module.exports = {
  loginSchema,
  createUserSchema,
  updateOtCapSchema,
  createSlotSchema,
  updateSlotSchema,
  decisionSchema,
  slotListQuerySchema,
  monthlyReportQuerySchema,
};
