// ============================================
// MAIN SERVER - Entry Point
// ============================================
// This is where everything comes together.
// It creates the Express app, attaches Socket.IO,
// mounts routes, and starts listening.
//
// ARCHITECTURE:
// 1. Express handles HTTP (REST API)
// 2. Socket.IO handles WebSocket (real-time events)
// 3. Both share the same HTTP server
// 4. GameEngine + SocketManager handle game logic
//
// WHY http.createServer?
// Express creates an HTTP server internally, but Socket.IO
// needs access to the raw HTTP server. So we create it explicitly
// and pass it to both Express and Socket.IO.

require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server: SocketServer } = require('socket.io');
const cors = require('cors');

const logger = require('./utils/logger');
const prisma = require('./config/database');

// Import routes
const authRoutes = require('./routes/auth.routes');
const wheelRoutes = require('./routes/wheel.routes');
const configRoutes = require('./routes/config.routes');
const transactionRoutes = require('./routes/transaction.routes');

// Import game components
const SocketManager = require('./game/SocketManager');
const GameEngine = require('./game/GameEngine');

// ============================================
// CREATE APP
// ============================================

const app = express();
const server = http.createServer(app);

// ============================================
// SOCKET.IO SETUP
// ============================================
const io = new SocketServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Initialize game components
const socketManager = new SocketManager(io);
const gameEngine = new GameEngine(socketManager);

// Make them accessible to controllers via app.set()
app.set('socketManager', socketManager);
app.set('gameEngine', gameEngine);

// ============================================
// MIDDLEWARE
// ============================================

// CORS: Allow frontend to make requests
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// Parse JSON request bodies
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  logger.debug('Server', `${req.method} ${req.url}`);
  next();
});

// ============================================
// ROUTES
// ============================================

app.use('/api/auth', authRoutes);
app.use('/api/wheels', wheelRoutes);
app.use('/api/config', configRoutes);
app.use('/api/transactions', transactionRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================
// ERROR HANDLING MIDDLEWARE
// ============================================
// This MUST be the last middleware.
// Express recognizes error handlers by having 4 parameters (err, req, res, next).
//
// WHY CENTRALIZED ERROR HANDLING?
// Instead of try-catching everywhere and sending different error formats,
// we catch all errors here and send consistent JSON responses.

app.use((err, req, res, next) => {
  // Log the error
  logger.error('Server', err.message, {
    statusCode: err.statusCode,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  // Determine status code
  const statusCode = err.statusCode || 500;

  // Send error response
  res.status(statusCode).json({
    success: false,
    message: err.isOperational ? err.message : 'Internal server error',
    // Only show stack trace in development
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ============================================
// START SERVER
// ============================================

const PORT = process.env.PORT || 3001;

async function start() {
  try {
    // Test database connection
    await prisma.$connect();
    logger.info('Server', 'Database connected');

    // Check for any wheels that were "spinning" when server last stopped
    // (edge case: server crash during game)
    const staleWheels = await prisma.spinWheel.findMany({
      where: { status: { in: ['spinning'] } },
    });

    for (const wheel of staleWheels) {
      logger.warn('Server', `Found stale spinning wheel ${wheel.id}, aborting...`);
      try {
        await require('./services/wheel.service').abortWheel(wheel.id);
      } catch (e) {
        logger.error('Server', `Failed to abort stale wheel ${wheel.id}`);
      }
    }

    // Also check for waiting wheels and start their countdown
    const waitingWheels = await prisma.spinWheel.findMany({
      where: { status: 'waiting' },
    });

    for (const wheel of waitingWheels) {
      const elapsed = Math.floor((Date.now() - wheel.createdAt.getTime()) / 1000);
      const remaining = wheel.maxWaitSeconds - elapsed;
      if (remaining > 0) {
        logger.info('Server', `Resuming countdown for wheel ${wheel.id} (${remaining}s remaining)`);
        gameEngine.startCountdown(wheel.id, remaining);
      } else {
        // Countdown already expired, handle immediately
        gameEngine.startCountdown(wheel.id, 1); // Trigger almost immediately
      }
    }

    server.listen(PORT, () => {
      logger.info('Server', `🚀 Server running on http://localhost:${PORT}`);
      logger.info('Server', `📡 Socket.IO ready for connections`);
      logger.info('Server', `🎰 Spin Wheel Game Server is LIVE!`);
    });
  } catch (error) {
    logger.error('Server', 'Failed to start server', { error: error.message });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Server', 'SIGTERM received, shutting down gracefully...');
  gameEngine.cleanup();
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});

process.on('SIGINT', async () => {
  logger.info('Server', 'SIGINT received, shutting down...');
  gameEngine.cleanup();
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});

start();
