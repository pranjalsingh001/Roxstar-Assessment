// ============================================
// AUTH SERVICE
// ============================================
// Handles all authentication logic: registration, login, token generation.
//
// WHY SEPARATE FROM CONTROLLER?
// The controller handles HTTP (req/res). The service handles BUSINESS LOGIC.
// This separation means you can reuse auth logic in WebSocket auth,
// CLI tools, or tests without needing Express.
//
// PATTERN: Service Layer Pattern
// Controller → Service → Database
// Each layer has a single responsibility.

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/database');
const { BadRequestError, UnauthorizedError, ConflictError } = require('../utils/errors');
const logger = require('../utils/logger');

const SALT_ROUNDS = 10; // bcrypt work factor. Higher = slower but more secure.

class AuthService {
  /**
   * Register a new user.
   * 
   * FLOW:
   * 1. Check if email/username already taken
   * 2. Hash the password (NEVER store plain text!)
   * 3. Create user in database
   * 4. Generate JWT token
   * 5. Return user data + token
   */
  async register({ username, email, password }) {
    // Check for existing user
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existing) {
      if (existing.email === email) {
        throw new ConflictError('Email already registered');
      }
      throw new ConflictError('Username already taken');
    }

    // Hash password
    // WHY HASH? If your database is breached, attackers can't see passwords.
    // bcrypt adds a random "salt" so identical passwords produce different hashes.
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Create user
    const user = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
      },
      select: {
        id: true,
        username: true,
        email: true,
        coins: true,
        role: true,
      },
    });

    // Generate token
    const token = this._generateToken(user.id);

    logger.info('AuthService', `User registered: ${username}`);
    return { user, token };
  }

  /**
   * Login an existing user.
   * 
   * FLOW:
   * 1. Find user by email
   * 2. Compare provided password with stored hash
   * 3. Generate JWT token
   * 4. Return user data + token
   */
  async login({ email, password }) {
    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // SECURITY: Don't reveal whether email exists
      throw new UnauthorizedError('Invalid email or password');
    }

    // Compare password with hash
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this._generateToken(user.id);

    logger.info('AuthService', `User logged in: ${user.username}`);
    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        coins: user.coins,
        role: user.role,
      },
      token,
    };
  }

  /**
   * Generate a JWT token.
   * 
   * WHAT'S INSIDE THE TOKEN:
   * - userId: identifies the user
   * - iat: issued at timestamp
   * - exp: expiration timestamp
   * 
   * The token is signed with JWT_SECRET. Only our server can verify it.
   */
  _generateToken(userId) {
    return jwt.sign(
      { userId },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );
  }
}

module.exports = new AuthService();
