// ============================================
// AUTH ROUTES
// ============================================
// Maps HTTP endpoints to controller methods.
// 
// WHY SEPARATE ROUTE FILES?
// As your app grows, having all routes in one file becomes messy.
// Separate route files keep things organized by domain.

const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const authMiddleware = require('../middleware/auth');

const router = Router();

// Public routes (no authentication required)
router.post('/register', (req, res, next) => authController.register(req, res, next));
router.post('/login', (req, res, next) => authController.login(req, res, next));

// Protected route (requires valid JWT)
router.get('/me', authMiddleware, (req, res, next) => authController.me(req, res, next));

module.exports = router;
