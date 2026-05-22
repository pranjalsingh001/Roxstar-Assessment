// ============================================
// ZOD VALIDATION SCHEMAS
// ============================================
// WHY ZOD?
// Never trust user input. Zod validates and transforms data
// at runtime, catching malformed requests before they reach
// your business logic. It's like a bouncer at the door.
//
// WHY NOT express-validator?
// Zod is more composable, works outside Express, and gives
// better TypeScript inference. It's the modern standard.

const { z } = require('zod');

// --- Auth Schemas ---

const registerSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be at most 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  email: z
    .string()
    .email('Invalid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password too long'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// --- Wheel Schemas ---

const createWheelSchema = z.object({
  entryFee: z
    .number()
    .int('Entry fee must be a whole number')
    .min(10, 'Entry fee must be at least 10 coins')
    .max(10000, 'Entry fee cannot exceed 10000 coins'),
});

// --- Config Schemas ---

const updateConfigSchema = z.object({
  winnerPoolPct: z
    .number()
    .int()
    .min(0)
    .max(100)
    .optional(),
  adminPoolPct: z
    .number()
    .int()
    .min(0)
    .max(100)
    .optional(),
  appPoolPct: z
    .number()
    .int()
    .min(0)
    .max(100)
    .optional(),
}).refine(
  (data) => {
    // If any percentage is provided, ensure they all sum to 100
    const winner = data.winnerPoolPct;
    const admin = data.adminPoolPct;
    const app = data.appPoolPct;
    if (winner !== undefined && admin !== undefined && app !== undefined) {
      return winner + admin + app === 100;
    }
    return true; // Partial updates are fine (we'll merge with existing)
  },
  { message: 'Pool percentages must sum to 100' }
);

module.exports = {
  registerSchema,
  loginSchema,
  createWheelSchema,
  updateConfigSchema,
};
