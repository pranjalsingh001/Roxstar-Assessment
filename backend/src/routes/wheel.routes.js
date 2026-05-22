// ============================================
// WHEEL ROUTES
// ============================================
// All wheel-related endpoints.
// Note the middleware chain: authMiddleware runs on ALL routes,
// adminOnly runs only on admin-specific routes.

const { Router } = require('express');
const wheelController = require('../controllers/wheel.controller');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = Router();

// All wheel routes require authentication
router.use(authMiddleware);

// User routes
router.get('/active', (req, res, next) => wheelController.getActive(req, res, next));
router.get('/history', (req, res, next) => wheelController.getHistory(req, res, next));
router.get('/:id', (req, res, next) => wheelController.getById(req, res, next));
router.post('/:id/join', (req, res, next) => wheelController.join(req, res, next));

// Admin-only routes
router.post('/', adminOnly, (req, res, next) => wheelController.create(req, res, next));
router.post('/:id/start', adminOnly, (req, res, next) => wheelController.start(req, res, next));
router.post('/:id/abort', adminOnly, (req, res, next) => wheelController.abort(req, res, next));

module.exports = router;
