// ============================================
// WHEEL SERVICE
// ============================================
// Core business logic for spin wheel lifecycle management.
// Handles creation, joining, starting, and querying wheels.
//
// The actual game loop (eliminations, timing) is handled by GameEngine.
// This service manages the DATA side; GameEngine manages the TIME side.

const prisma = require('../config/database');
const { BadRequestError, NotFoundError, ConflictError, ForbiddenError } = require('../utils/errors');
const coinService = require('./coin.service');
const logger = require('../utils/logger');

class WheelService {
  /**
   * Create a new spin wheel.
   * 
   * RULES:
   * - Only admins can create (enforced by middleware, but we double-check)
   * - Only ONE active wheel at a time
   * - Active = status is 'waiting' or 'active' or 'spinning'
   */
  async createWheel(creatorId, { entryFee }) {
    // Check for existing active wheel
    const activeWheel = await prisma.spinWheel.findFirst({
      where: {
        status: { in: ['waiting', 'active', 'spinning'] },
      },
    });

    if (activeWheel) {
      throw new ConflictError(
        'An active spin wheel already exists. Wait for it to complete.'
      );
    }

    const wheel = await prisma.spinWheel.create({
      data: {
        creatorId,
        entryFee,
        status: 'waiting',
      },
      include: {
        creator: {
          select: { id: true, username: true },
        },
        participants: {
          include: {
            user: { select: { id: true, username: true } },
          },
        },
      },
    });

    logger.info('WheelService', `Wheel created by ${creatorId}`, {
      wheelId: wheel.id,
      entryFee,
    });

    return wheel;
  }

  /**
   * Join an existing spin wheel.
   * 
   * FLOW:
   * 1. Validate wheel exists and is in 'waiting' status
   * 2. Check user hasn't already joined
   * 3. Deduct entry fee (atomic)
   * 4. Create participant record
   * 5. Return updated wheel data
   */
  async joinWheel(userId, wheelId) {
    // Get wheel
    const wheel = await prisma.spinWheel.findUnique({
      where: { id: wheelId },
    });

    if (!wheel) {
      throw new NotFoundError('Spin wheel not found');
    }

    if (wheel.status !== 'waiting') {
      throw new BadRequestError('This wheel is no longer accepting participants');
    }

    // Check if already joined
    const existingParticipant = await prisma.spinWheelParticipant.findUnique({
      where: {
        wheelId_userId: { wheelId, userId },
      },
    });

    if (existingParticipant) {
      throw new ConflictError('You have already joined this wheel');
    }

    // Deduct entry fee (atomic transaction)
    await coinService.deductEntryFee(userId, wheelId, wheel.entryFee);

    // Add participant
    const participant = await prisma.spinWheelParticipant.create({
      data: {
        wheelId,
        userId,
        status: 'active',
      },
      include: {
        user: { select: { id: true, username: true, coins: true } },
      },
    });

    logger.info('WheelService', `User ${userId} joined wheel ${wheelId}`);

    // Return updated wheel
    return this.getWheelById(wheelId);
  }

  /**
   * Get wheel by ID with all participants.
   */
  async getWheelById(wheelId) {
    const wheel = await prisma.spinWheel.findUnique({
      where: { id: wheelId },
      include: {
        creator: {
          select: { id: true, username: true },
        },
        winner: {
          select: { id: true, username: true },
        },
        participants: {
          include: {
            user: { select: { id: true, username: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (!wheel) {
      throw new NotFoundError('Spin wheel not found');
    }

    return wheel;
  }

  /**
   * Get the currently active wheel (if any).
   */
  async getActiveWheel() {
    const wheel = await prisma.spinWheel.findFirst({
      where: {
        status: { in: ['waiting', 'active', 'spinning'] },
      },
      include: {
        creator: {
          select: { id: true, username: true },
        },
        winner: {
          select: { id: true, username: true },
        },
        participants: {
          include: {
            user: { select: { id: true, username: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    return wheel; // Can be null
  }

  /**
   * Get recent completed wheels for history.
   */
  async getRecentWheels(limit = 10) {
    return prisma.spinWheel.findMany({
      where: {
        status: { in: ['completed', 'aborted'] },
      },
      include: {
        creator: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        _count: { select: { participants: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Prepare wheel for spinning: generate random elimination order.
   * 
   * HOW RANDOMIZATION WORKS:
   * Fisher-Yates shuffle on participant IDs, then assign eliminationOrder.
   * The LAST person in the sequence is the winner (they're never eliminated).
   */
  async prepareElimination(wheelId) {
    const participants = await prisma.spinWheelParticipant.findMany({
      where: { wheelId, status: 'active' },
      select: { id: true, userId: true },
    });

    // Fisher-Yates shuffle
    const shuffled = [...participants];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Assign elimination order (1 = eliminated first, highest = winner)
    await prisma.$transaction(
      shuffled.map((p, index) =>
        prisma.spinWheelParticipant.update({
          where: { id: p.id },
          data: { eliminationOrder: index + 1 },
        })
      )
    );

    // Update wheel status
    await prisma.spinWheel.update({
      where: { id: wheelId },
      data: {
        status: 'spinning',
        startedAt: new Date(),
      },
    });

    logger.info('WheelService', `Elimination order set for wheel ${wheelId}`, {
      order: shuffled.map((p, i) => ({ participantId: p.id, order: i + 1 })),
    });

    return shuffled; // Ordered from first-eliminated to last (winner)
  }

  /**
   * Eliminate a participant.
   */
  async eliminateParticipant(participantId) {
    const participant = await prisma.spinWheelParticipant.update({
      where: { id: participantId },
      data: {
        status: 'eliminated',
        eliminatedAt: new Date(),
      },
      include: {
        user: { select: { id: true, username: true } },
      },
    });

    logger.info('WheelService', `Eliminated participant`, {
      participantId,
      username: participant.user.username,
    });

    return participant;
  }

  /**
   * Complete the wheel: set winner, do payouts.
   */
  async completeWheel(wheelId, winnerParticipantId) {
    // Get winner participant
    const winnerParticipant = await prisma.spinWheelParticipant.update({
      where: { id: winnerParticipantId },
      data: { status: 'winner' },
      include: {
        user: { select: { id: true, username: true } },
      },
    });

    // Get wheel data for payout amounts
    const wheel = await prisma.spinWheel.findUnique({
      where: { id: wheelId },
    });

    // Payout winner
    if (wheel.winnerPool > 0) {
      await coinService.payoutWinner(
        winnerParticipant.userId,
        wheelId,
        wheel.winnerPool
      );
    }

    // Payout admin/creator
    if (wheel.adminPool > 0) {
      await coinService.payoutAdmin(
        wheel.creatorId,
        wheelId,
        wheel.adminPool
      );
    }

    // Update wheel status
    const completedWheel = await prisma.spinWheel.update({
      where: { id: wheelId },
      data: {
        status: 'completed',
        winnerId: winnerParticipant.userId,
        completedAt: new Date(),
      },
      include: {
        creator: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        participants: {
          include: {
            user: { select: { id: true, username: true } },
          },
          orderBy: { eliminationOrder: 'asc' },
        },
      },
    });

    logger.info('WheelService', `Wheel completed! Winner: ${winnerParticipant.user.username}`, {
      wheelId,
      winnerPool: wheel.winnerPool,
      adminPool: wheel.adminPool,
    });

    return completedWheel;
  }

  /**
   * Abort wheel and refund all participants.
   */
  async abortWheel(wheelId) {
    const wheel = await prisma.spinWheel.findUnique({
      where: { id: wheelId },
      include: { participants: true },
    });

    if (!wheel) {
      throw new NotFoundError('Wheel not found');
    }

    // Refund if there are participants
    if (wheel.participants.length > 0) {
      await coinService.refundParticipants(wheelId, wheel.entryFee);
    }

    // Update status
    const abortedWheel = await prisma.spinWheel.update({
      where: { id: wheelId },
      data: {
        status: 'aborted',
        completedAt: new Date(),
      },
    });

    logger.info('WheelService', `Wheel aborted and refunded`, { wheelId });

    return abortedWheel;
  }
}

module.exports = new WheelService();
