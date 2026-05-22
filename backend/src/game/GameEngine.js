// ============================================
// GAME ENGINE
// ============================================
// The heart of the game. Manages the spin wheel lifecycle:
// - Auto-start countdown (3 minutes)
// - Elimination loop (every 7 seconds)
// - Winner determination and payouts
// - Abort and refund logic
//
// WHY A SEPARATE CLASS?
// The game has TIME-BASED logic (timers, intervals). This doesn't
// belong in a REST controller or a database service. The GameEngine
// orchestrates the TEMPORAL flow of the game.
//
// DESIGN PATTERN: State Machine
// The wheel moves through states: waiting → spinning → completed/aborted
// The GameEngine manages these transitions.
//
// IMPORTANT: This runs on the SERVER, not the client.
// The server is the "source of truth" for game state.
// This prevents cheating — clients can't manipulate the game.

const wheelService = require('../services/wheel.service');
const prisma = require('../config/database');
const logger = require('../utils/logger');

class GameEngine {
  constructor(socketManager) {
    this.socketManager = socketManager;
    this.activeTimers = new Map();    // wheelId → timer references
    this.countdownTimers = new Map(); // wheelId → countdown interval

    logger.info('GameEngine', 'Game engine initialized');
  }

  /**
   * Start the auto-start countdown for a wheel.
   * Called when a wheel is created.
   * 
   * FLOW:
   * 1. Wait 3 minutes (180 seconds)
   * 2. Check participant count
   * 3. If >= 3: start the game
   * 4. If < 3: abort and refund
   * 
   * Also broadcasts countdown ticks every second to connected clients.
   */
  startCountdown(wheelId, durationSeconds = 180) {
    let remaining = durationSeconds;

    logger.info('GameEngine', `Starting ${durationSeconds}s countdown for wheel ${wheelId}`);

    // Tick every second
    const countdownInterval = setInterval(() => {
      remaining--;

      // Broadcast countdown every 5 seconds (reduce network traffic)
      if (remaining % 5 === 0 || remaining <= 10) {
        this.socketManager.emitCountdown(wheelId, remaining);
      }

      if (remaining <= 0) {
        clearInterval(countdownInterval);
        this.countdownTimers.delete(wheelId);
        this._handleCountdownEnd(wheelId);
      }
    }, 1000);

    this.countdownTimers.set(wheelId, countdownInterval);
  }

  /**
   * Handle countdown expiration.
   * Check participant count and either start or abort.
   */
  async _handleCountdownEnd(wheelId) {
    try {
      const wheel = await wheelService.getWheelById(wheelId);

      if (!wheel || wheel.status !== 'waiting') {
        logger.warn('GameEngine', 'Wheel no longer waiting at countdown end', { wheelId });
        return;
      }

      if (wheel.participants.length >= 3) {
        logger.info('GameEngine', `Auto-starting wheel ${wheelId} with ${wheel.participants.length} participants`);
        await this.startGame(wheelId);
      } else {
        logger.info('GameEngine', `Aborting wheel ${wheelId} — only ${wheel.participants.length} participants`);
        await this._abortWheel(wheelId);
      }
    } catch (error) {
      logger.error('GameEngine', 'Error handling countdown end', { wheelId, error: error.message });
    }
  }

  /**
   * START THE GAME!
   * 
   * This is the main game loop:
   * 1. Generate random elimination order
   * 2. Notify all clients the game has started
   * 3. Start eliminating players every 7 seconds
   * 4. When one player remains, declare winner and payout
   */
  async startGame(wheelId) {
    try {
      // Cancel any running countdown
      if (this.countdownTimers.has(wheelId)) {
        clearInterval(this.countdownTimers.get(wheelId));
        this.countdownTimers.delete(wheelId);
      }

      // Prepare elimination order (shuffle participants)
      const eliminationOrder = await wheelService.prepareElimination(wheelId);

      // Get updated wheel data
      const wheel = await wheelService.getWheelById(wheelId);

      // Notify clients
      this.socketManager.emitWheelStarted(wheelId, wheel.participants);

      logger.info('GameEngine', `Game started for wheel ${wheelId}`, {
        participants: eliminationOrder.length,
      });

      // Start elimination loop
      // eliminationOrder[0] is eliminated first, last one is the winner
      let currentIndex = 0;
      const totalToEliminate = eliminationOrder.length - 1; // Don't eliminate the winner

      const eliminationInterval = setInterval(async () => {
        try {
          if (currentIndex >= totalToEliminate) {
            // Game over! Last person standing wins
            clearInterval(eliminationInterval);
            this.activeTimers.delete(wheelId);

            const winnerId = eliminationOrder[eliminationOrder.length - 1].id;
            await this._declareWinner(wheelId, winnerId);
            return;
          }

          // Eliminate the next player
          const participantToEliminate = eliminationOrder[currentIndex];
          const eliminated = await wheelService.eliminateParticipant(participantToEliminate.id);

          const remainingCount = totalToEliminate - currentIndex;

          // Notify clients
          this.socketManager.emitElimination(wheelId, eliminated, remainingCount);

          currentIndex++;

          logger.info('GameEngine', `Eliminated player ${currentIndex}/${totalToEliminate}`, {
            wheelId,
            username: eliminated.user.username,
            remaining: remainingCount,
          });
        } catch (error) {
          logger.error('GameEngine', 'Error during elimination', {
            wheelId,
            error: error.message,
          });
        }
      }, 7000); // 7 seconds between eliminations

      this.activeTimers.set(wheelId, eliminationInterval);

    } catch (error) {
      logger.error('GameEngine', 'Error starting game', { wheelId, error: error.message });
      // Try to abort gracefully
      await this._abortWheel(wheelId);
    }
  }

  /**
   * Declare the winner and process payouts.
   */
  async _declareWinner(wheelId, winnerParticipantId) {
    try {
      const completedWheel = await wheelService.completeWheel(wheelId, winnerParticipantId);

      // Notify all clients
      this.socketManager.emitWinner(wheelId, completedWheel);

      // Update balances for all connected users
      await this.socketManager.emitAllBalanceUpdates();

      logger.info('GameEngine', `🏆 Winner declared!`, {
        wheelId,
        winner: completedWheel.winner.username,
        prize: completedWheel.winnerPool,
      });
    } catch (error) {
      logger.error('GameEngine', 'Error declaring winner', {
        wheelId,
        error: error.message,
      });
    }
  }

  /**
   * Abort the wheel and refund all participants.
   */
  async _abortWheel(wheelId) {
    try {
      await wheelService.abortWheel(wheelId);

      // Notify clients
      this.socketManager.emitWheelAborted(wheelId, 'Not enough participants (minimum 3 required)');

      // Update balances for refunded users
      await this.socketManager.emitAllBalanceUpdates();

      logger.info('GameEngine', 'Wheel aborted and refunds processed', { wheelId });
    } catch (error) {
      logger.error('GameEngine', 'Error aborting wheel', {
        wheelId,
        error: error.message,
      });
    }
  }

  /**
   * Clean up all timers (called on server shutdown).
   */
  cleanup() {
    for (const [wheelId, timer] of this.activeTimers) {
      clearInterval(timer);
    }
    for (const [wheelId, timer] of this.countdownTimers) {
      clearInterval(timer);
    }
    this.activeTimers.clear();
    this.countdownTimers.clear();
    logger.info('GameEngine', 'All timers cleaned up');
  }
}

module.exports = GameEngine;
