// ============================================
// COIN SERVICE
// ============================================
// Handles ALL coin operations with ATOMIC TRANSACTIONS.
//
// WHY IS THIS CRITICAL?
// Imagine two users join a wheel at the same time. Without transactions:
// 1. User A reads balance: 1000
// 2. User B reads balance: 1000
// 3. User A deducts 100: writes 900
// 4. User B deducts 100: writes 900 (should be 800!)
// This is a RACE CONDITION. Transactions prevent this.
//
// WHAT IS AN ATOMIC TRANSACTION?
// "Atomic" means "all or nothing." Either ALL operations succeed,
// or ALL are rolled back. No partial state.
//
// INTERVIEW GOLD: This is the most important concept here.
// Understanding transactions separates junior from mid-level devs.

const prisma = require('../config/database');
const { BadRequestError } = require('../utils/errors');
const logger = require('../utils/logger');

class CoinService {
  /**
   * Deduct entry fee from a user and distribute to pools.
   * 
   * This is a TRANSACTION: if any step fails, everything rolls back.
   * 
   * FLOW:
   * 1. Verify user has enough coins
   * 2. Deduct entry fee from user
   * 3. Calculate pool splits (winner%, admin%, app%)
   * 4. Add to wheel's pool columns
   * 5. Record the transaction
   * 
   * All 5 steps happen atomically.
   */
  async deductEntryFee(userId, wheelId, entryFee) {
    // Get pool percentages from config
    const config = await this._getPoolConfig();

    // Calculate splits
    // WHY Math.floor? Coins are integers. We can't have 33.33 coins.
    // floor() rounds down, and any remainder goes to app pool.
    const winnerAmount = Math.floor(entryFee * config.winnerPct / 100);
    const adminAmount = Math.floor(entryFee * config.adminPct / 100);
    const appAmount = entryFee - winnerAmount - adminAmount; // Remainder goes to app

    logger.debug('CoinService', 'Distributing entry fee', {
      entryFee,
      winnerAmount,
      adminAmount,
      appAmount,
    });

    // Execute atomic transaction
    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Get current user balance (inside transaction for consistency)
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { coins: true },
      });

      if (!user) {
        throw new BadRequestError('User not found');
      }

      if (user.coins < entryFee) {
        throw new BadRequestError(
          `Insufficient coins. You have ${user.coins} but need ${entryFee}`
        );
      }

      // Step 2: Deduct from user
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { coins: { decrement: entryFee } },
        select: { coins: true },
      });

      // Step 3: Add to wheel pools
      await tx.spinWheel.update({
        where: { id: wheelId },
        data: {
          winnerPool: { increment: winnerAmount },
          adminPool: { increment: adminAmount },
          appPool: { increment: appAmount },
        },
      });

      // Step 4: Record transaction
      await tx.transaction.create({
        data: {
          userId,
          wheelId,
          type: 'entry_fee',
          amount: -entryFee, // Negative = debit
          balanceAfter: updatedUser.coins,
        },
      });

      return updatedUser;
    });

    logger.info('CoinService', `Entry fee deducted from user ${userId}`, {
      entryFee,
      newBalance: result.coins,
    });

    return result;
  }

  /**
   * Pay out the winner's accumulated pool.
   * Atomic: credit winner + record transaction.
   */
  async payoutWinner(userId, wheelId, amount) {
    const result = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { coins: { increment: amount } },
        select: { coins: true },
      });

      await tx.transaction.create({
        data: {
          userId,
          wheelId,
          type: 'winner_payout',
          amount: amount, // Positive = credit
          balanceAfter: updatedUser.coins,
        },
      });

      return updatedUser;
    });

    logger.info('CoinService', `Winner payout to user ${userId}`, {
      amount,
      newBalance: result.coins,
    });

    return result;
  }

  /**
   * Pay out the admin/owner's accumulated pool.
   * Atomic: credit admin + record transaction.
   */
  async payoutAdmin(userId, wheelId, amount) {
    const result = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { coins: { increment: amount } },
        select: { coins: true },
      });

      await tx.transaction.create({
        data: {
          userId,
          wheelId,
          type: 'admin_payout',
          amount: amount,
          balanceAfter: updatedUser.coins,
        },
      });

      return updatedUser;
    });

    logger.info('CoinService', `Admin payout to user ${userId}`, {
      amount,
      newBalance: result.coins,
    });

    return result;
  }

  /**
   * Refund all participants when a wheel is aborted.
   * Each refund is its own transaction for proper audit trail.
   */
  async refundParticipants(wheelId, entryFee) {
    const participants = await prisma.spinWheelParticipant.findMany({
      where: { wheelId },
      select: { userId: true },
    });

    logger.info('CoinService', `Refunding ${participants.length} participants`, {
      wheelId,
      entryFee,
    });

    // Refund each participant atomically
    await prisma.$transaction(async (tx) => {
      for (const participant of participants) {
        const updatedUser = await tx.user.update({
          where: { id: participant.userId },
          data: { coins: { increment: entryFee } },
          select: { coins: true },
        });

        await tx.transaction.create({
          data: {
            userId: participant.userId,
            wheelId,
            type: 'refund',
            amount: entryFee,
            balanceAfter: updatedUser.coins,
          },
        });
      }
    });

    logger.info('CoinService', 'All refunds completed', { wheelId });
  }

  /**
   * Get pool distribution percentages from database config.
   * Falls back to sensible defaults if config is missing.
   */
  async _getPoolConfig() {
    const configs = await prisma.gameConfig.findMany({
      where: {
        key: {
          in: ['winner_pool_pct', 'admin_pool_pct', 'app_pool_pct'],
        },
      },
    });

    const configMap = {};
    configs.forEach((c) => {
      configMap[c.key] = parseInt(c.value, 10);
    });

    return {
      winnerPct: configMap['winner_pool_pct'] || 70,
      adminPct: configMap['admin_pool_pct'] || 20,
      appPct: configMap['app_pool_pct'] || 10,
    };
  }
}

module.exports = new CoinService();
