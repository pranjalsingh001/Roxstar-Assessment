// ============================================
// ADMIN-ONLY MIDDLEWARE
// ============================================
// This runs AFTER the auth middleware. It assumes req.user exists.
// It simply checks if the user's role is "admin".
//
// PATTERN: Layered middleware
// Route: authMiddleware → adminOnly → controller
// This gives us granular access control without cluttering controllers.
//
// INTERVIEW TIP: This is an example of the "Chain of Responsibility" 
// pattern. Each middleware handles one concern and passes control.

const { ForbiddenError } = require('../utils/errors');

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') {
    return next(new ForbiddenError('Admin access required'));
  }
  next();
}

module.exports = adminOnly;
