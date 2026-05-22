// ============================================
// WHEEL CONTROLLER
// ============================================
// Handles HTTP endpoints for wheel operations.
// The actual game loop runs through GameEngine + SocketManager.

const wheelService = require('../services/wheel.service');
const { createWheelSchema } = require('../validators/schemas');
const logger = require('../utils/logger');

class WheelController {
  /**
   * POST /api/wheels
   * Admin creates a new spin wheel.
   */
  async create(req, res, next) {
    try {
      const validated = createWheelSchema.parse(req.body);
      const wheel = await wheelService.createWheel(req.user.id, validated);

      // Notify via Socket.IO (attached to req by server setup)
      if (req.app.get('socketManager')) {
        req.app.get('socketManager').emitWheelCreated(wheel);
      }

      res.status(201).json({
        success: true,
        message: 'Spin wheel created',
        data: { wheel },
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
   * GET /api/wheels/active
   * Get the currently active wheel.
   */
  async getActive(req, res, next) {
    try {
      const wheel = await wheelService.getActiveWheel();
      res.json({
        success: true,
        data: { wheel }, // Can be null
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/wheels/:id
   * Get wheel details by ID.
   */
  async getById(req, res, next) {
    try {
      const wheel = await wheelService.getWheelById(req.params.id);
      res.json({
        success: true,
        data: { wheel },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/wheels/:id/join
   * User joins a spin wheel by paying entry fee.
   */
  async join(req, res, next) {
    try {
      const wheel = await wheelService.joinWheel(req.user.id, req.params.id);

      // Notify via Socket.IO
      if (req.app.get('socketManager')) {
        req.app.get('socketManager').emitPlayerJoined(wheel, req.user);
      }

      res.json({
        success: true,
        message: 'Joined spin wheel',
        data: { wheel },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/wheels/:id/start
   * Admin manually starts the wheel.
   */
  async start(req, res, next) {
    try {
      const wheelId = req.params.id;

      // Validate the wheel can start
      const wheel = await wheelService.getWheelById(wheelId);

      if (wheel.status !== 'waiting') {
        return res.status(400).json({
          success: false,
          message: 'Wheel is not in waiting status',
        });
      }

      if (wheel.participants.length < 3) {
        return res.status(400).json({
          success: false,
          message: `Need at least 3 participants (currently ${wheel.participants.length})`,
        });
      }

      // Start the game through GameEngine
      const gameEngine = req.app.get('gameEngine');
      if (gameEngine) {
        await gameEngine.startGame(wheelId);
      }

      res.json({
        success: true,
        message: 'Wheel started!',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/wheels/:id/abort
   * Admin manually aborts the wheel, triggering refunds.
   */
  async abort(req, res, next) {
    try {
      const wheelId = req.params.id;
      const wheel = await wheelService.getWheelById(wheelId);

      if (wheel.status !== 'waiting' && wheel.status !== 'spinning') {
        return res.status(400).json({
          success: false,
          message: 'Can only abort waiting or spinning wheels',
        });
      }

      const gameEngine = req.app.get('gameEngine');
      if (gameEngine) {
        await gameEngine._abortWheel(wheelId);
      } else {
        await wheelService.abortWheel(wheelId);
      }

      res.json({
        success: true,
        message: 'Wheel aborted and refunded successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/wheels/history
   * Get recent completed/aborted wheels.
   */
  async getHistory(req, res, next) {
    try {
      const wheels = await wheelService.getRecentWheels(20);
      res.json({
        success: true,
        data: { wheels },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new WheelController();
