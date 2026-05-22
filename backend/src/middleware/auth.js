// ============================================
// JWT AUTHENTICATION MIDDLEWARE
// ============================================
// HOW IT WORKS:
// 1. Client sends JWT in the "Authorization: Bearer <token>" header
// 2. This middleware extracts and verifies the token
// 3. If valid, it attaches the user data to req.user
// 4. If invalid, it returns 401 Unauthorized
//
// WHY MIDDLEWARE PATTERN?
// Instead of copy-pasting auth checks in every route, middleware
// sits in front of routes and runs automatically. This is the
// "Don't Repeat Yourself" (DRY) principle in action.
//
// REQUEST FLOW:
// Client → auth middleware → route handler
//                ↓ (if invalid)
//              401 response

const jwt = require('jsonwebtoken');
const prisma = require('../config/database');
const { UnauthorizedError } = require('../utils/errors');
const logger = require('../utils/logger');

async function authMiddleware(req, res, next) {
  try {
    // Step 1: Extract token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token = authHeader.split(' ')[1];

    // Step 2: Verify token signature and expiration
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Step 3: Fetch fresh user data (token might have stale info)
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        username: true,
        email: true,
        coins: true,
        role: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    // Step 4: Attach user to request object
    req.user = user;
    next(); // Pass control to the next middleware/route

  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return next(new UnauthorizedError('Invalid token'));
    }
    if (error.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Token expired'));
    }
    next(error);
  }
}

module.exports = authMiddleware;
