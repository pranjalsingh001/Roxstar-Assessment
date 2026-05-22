// ============================================
// CONFIG CONTROLLER
// ============================================
// Manages game configuration (pool percentages).
// Only admins can read/update config.

const prisma = require('../config/database');
const { updateConfigSchema } = require('../validators/schemas');
const logger = require('../utils/logger');

class ConfigController {
  /**
   * GET /api/config
   * Get all game configuration values.
   */
  async getAll(req, res, next) {
    try {
      const configs = await prisma.gameConfig.findMany({
        orderBy: { key: 'asc' },
      });

      // Transform array to object for easier consumption
      const configObj = {};
      configs.forEach((c) => {
        configObj[c.key] = {
          value: c.value,
          description: c.description,
          updatedAt: c.updatedAt,
        };
      });

      res.json({
        success: true,
        data: { config: configObj },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/config
   * Update pool percentages. Must sum to 100.
   */
  async update(req, res, next) {
    try {
      const validated = updateConfigSchema.parse(req.body);

      const updates = [];

      if (validated.winnerPoolPct !== undefined) {
        updates.push(
          prisma.gameConfig.upsert({
            where: { key: 'winner_pool_pct' },
            update: { value: String(validated.winnerPoolPct) },
            create: {
              key: 'winner_pool_pct',
              value: String(validated.winnerPoolPct),
              description: 'Percentage of entry fee that goes to winner pool',
            },
          })
        );
      }

      if (validated.adminPoolPct !== undefined) {
        updates.push(
          prisma.gameConfig.upsert({
            where: { key: 'admin_pool_pct' },
            update: { value: String(validated.adminPoolPct) },
            create: {
              key: 'admin_pool_pct',
              value: String(validated.adminPoolPct),
              description: 'Percentage of entry fee that goes to admin/owner pool',
            },
          })
        );
      }

      if (validated.appPoolPct !== undefined) {
        updates.push(
          prisma.gameConfig.upsert({
            where: { key: 'app_pool_pct' },
            update: { value: String(validated.appPoolPct) },
            create: {
              key: 'app_pool_pct',
              value: String(validated.appPoolPct),
              description: 'Percentage of entry fee that goes to app/platform pool',
            },
          })
        );
      }

      if (updates.length > 0) {
        await prisma.$transaction(updates);
      }

      logger.info('ConfigController', 'Config updated', validated);

      res.json({
        success: true,
        message: 'Configuration updated',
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
}

module.exports = new ConfigController();
