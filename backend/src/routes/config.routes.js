// ============================================
// CONFIG ROUTES
// ============================================
// Admin-only routes for managing game configuration.

const { Router } = require('express');
const configController = require('../controllers/config.controller');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = Router();

// All config routes require admin access
router.use(authMiddleware, adminOnly);

router.get('/', (req, res, next) => configController.getAll(req, res, next));
router.put('/', (req, res, next) => configController.update(req, res, next));

module.exports = router;
