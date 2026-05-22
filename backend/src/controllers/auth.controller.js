// ============================================
// AUTH CONTROLLER
// ============================================
// Controllers are the "traffic cops" of your app.
// They receive HTTP requests, call the right service, and send responses.
//
// RULE: Controllers should be THIN.
// No business logic here — that belongs in services.
// Controllers only handle: parse input → call service → format output.

const authService = require('../services/auth.service');
const { registerSchema, loginSchema } = require('../validators/schemas');

class AuthController {
  /**
   * POST /api/auth/register
   * Creates a new user account.
   */
  async register(req, res, next) {
    try {
      // Validate input
      const validated = registerSchema.parse(req.body);

      // Call service
      const result = await authService.register(validated);

      // Send response
      res.status(201).json({
        success: true,
        message: 'Registration successful',
        data: result,
      });
    } catch (error) {
      // If Zod validation fails, format the error nicely
      if (error.name === 'ZodError') {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      next(error); // Pass to error handler middleware
    }
  }

  /**
   * POST /api/auth/login
   * Authenticates a user and returns a JWT token.
   */
  async login(req, res, next) {
    try {
      const validated = loginSchema.parse(req.body);
      const result = await authService.login(validated);

      res.json({
        success: true,
        message: 'Login successful',
        data: result,
      });
    } catch (error) {
      if (error.name === 'ZodError') {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      next(error);
    }
  }

  /**
   * GET /api/auth/me
   * Returns the current user's profile.
   * req.user is set by the auth middleware.
   */
  async me(req, res, next) {
    try {
      res.json({
        success: true,
        data: { user: req.user },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
