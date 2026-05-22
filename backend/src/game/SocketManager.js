// ============================================
// SOCKET MANAGER
// ============================================
// Manages all Socket.IO connections and events.
//
// WHY SOCKET.IO INSTEAD OF REST?
// REST is request-response: client asks, server answers.
// But in a multiplayer game, the SERVER needs to PUSH updates
// to ALL clients simultaneously. That's what WebSockets do.
//
// Socket.IO ROOMS:
// Each wheel gets a "room". When we emit to a room, ALL clients
// in that room receive the event. This is how we broadcast
// elimination events to everyone watching the same game.
//
// ARCHITECTURE:
// - SocketManager handles the COMMUNICATION layer
// - GameEngine handles the GAME LOGIC layer
// - They work together but have separate responsibilities

const jwt = require('jsonwebtoken');
const prisma = require('../config/database');
const logger = require('../utils/logger');

class SocketManager {
  constructor(io) {
    this.io = io;
    this.connectedUsers = new Map(); // userId → socket.id mapping

    this._setupMiddleware();
    this._setupEventHandlers();

    logger.info('SocketManager', 'Socket.IO manager initialized');
  }

  /**
   * AUTHENTICATION MIDDLEWARE FOR SOCKETS
   * 
   * Just like REST routes need auth middleware,
   * WebSocket connections need authentication too.
   * The client sends the JWT token during the handshake.
   */
  _setupMiddleware() {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token;
        if (!token) {
          return next(new Error('Authentication required'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: { id: true, username: true, role: true, coins: true },
        });

        if (!user) {
          return next(new Error('User not found'));
        }

        // Attach user to socket (like req.user in Express)
        socket.user = user;
        next();
      } catch (error) {
        logger.error('SocketManager', 'Auth failed', { error: error.message });
        next(new Error('Invalid token'));
      }
    });
  }

  /**
   * Set up event listeners for each connected client.
   * 
   * EVENT FLOW:
   * 1. Client connects → we store their socket
   * 2. Client joins a wheel room → they receive wheel-specific events
   * 3. Client disconnects → we clean up
   */
  _setupEventHandlers() {
    this.io.on('connection', (socket) => {
      const user = socket.user;
      this.connectedUsers.set(user.id, socket.id);

      logger.info('SocketManager', `User connected: ${user.username}`, {
        socketId: socket.id,
        totalConnected: this.connectedUsers.size,
      });

      // Send initial data to the newly connected client
      socket.emit('user:connected', {
        userId: user.id,
        username: user.username,
        coins: user.coins,
      });

      // --- Join a wheel room ---
      socket.on('wheel:join-room', (wheelId) => {
        socket.join(`wheel:${wheelId}`);
        logger.debug('SocketManager', `${user.username} joined room wheel:${wheelId}`);
      });

      // --- Leave a wheel room ---
      socket.on('wheel:leave-room', (wheelId) => {
        socket.leave(`wheel:${wheelId}`);
        logger.debug('SocketManager', `${user.username} left room wheel:${wheelId}`);
      });

      // --- Disconnect ---
      socket.on('disconnect', (reason) => {
        this.connectedUsers.delete(user.id);
        logger.info('SocketManager', `User disconnected: ${user.username}`, {
          reason,
          totalConnected: this.connectedUsers.size,
        });
      });
    });
  }

  // ============================================
  // EMIT METHODS (Server → Client)
  // ============================================
  // These are called by the GameEngine and controllers
  // to push updates to clients.

  /** Notify ALL clients that a new wheel was created */
  emitWheelCreated(wheel) {
    this.io.emit('wheel:created', { wheel });
    logger.debug('SocketManager', 'Emitted wheel:created');
  }

  /** Notify wheel room that a player joined */
  emitPlayerJoined(wheel, user) {
    this.io.emit('wheel:player-joined', {
      wheel,
      user: { id: user.id, username: user.username },
    });
    logger.debug('SocketManager', `Emitted wheel:player-joined - ${user.username}`);
  }

  /** Notify wheel room of countdown tick */
  emitCountdown(wheelId, secondsRemaining) {
    this.io.to(`wheel:${wheelId}`).emit('wheel:countdown', {
      wheelId,
      secondsRemaining,
    });
  }

  /** Notify wheel room that the game started */
  emitWheelStarted(wheelId, participants) {
    this.io.emit('wheel:started', {
      wheelId,
      participants,
    });
    logger.debug('SocketManager', 'Emitted wheel:started');
  }

  /** Notify wheel room of an elimination */
  emitElimination(wheelId, eliminatedUser, remainingCount) {
    this.io.emit('wheel:elimination', {
      wheelId,
      eliminated: {
        id: eliminatedUser.user.id,
        username: eliminatedUser.user.username,
      },
      remainingCount,
    });
    logger.debug('SocketManager', `Emitted wheel:elimination - ${eliminatedUser.user.username}`);
  }

  /** Notify everyone of the winner */
  emitWinner(wheelId, wheel) {
    this.io.emit('wheel:winner', {
      wheelId,
      winner: wheel.winner,
      winnerPool: wheel.winnerPool,
      adminPool: wheel.adminPool,
      wheel,
    });
    logger.debug('SocketManager', 'Emitted wheel:winner');
  }

  /** Notify everyone that wheel was aborted */
  emitWheelAborted(wheelId, reason) {
    this.io.emit('wheel:aborted', {
      wheelId,
      reason,
    });
    logger.debug('SocketManager', 'Emitted wheel:aborted');
  }

  /** Send updated balance to a specific user */
  emitBalanceUpdate(userId, newBalance) {
    const socketId = this.connectedUsers.get(userId);
    if (socketId) {
      this.io.to(socketId).emit('user:balance', { coins: newBalance });
    }
  }

  /** Send balance update to all connected users (after join/payout) */
  async emitAllBalanceUpdates() {
    for (const [userId, socketId] of this.connectedUsers) {
      try {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { coins: true },
        });
        if (user) {
          this.io.to(socketId).emit('user:balance', { coins: user.coins });
        }
      } catch (err) {
        // Non-critical, just log
        logger.warn('SocketManager', `Failed to send balance to ${userId}`);
      }
    }
  }
}

module.exports = SocketManager;
