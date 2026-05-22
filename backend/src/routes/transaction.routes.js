// ============================================
// TRANSACTION ROUTES
// ============================================
// Users can view their own transaction history.

const { Router } = require('express');
const authMiddleware = require('../middleware/auth');
const prisma = require('../config/database');

const router = Router();

router.use(authMiddleware);

// GET /api/transactions - Get current user's transaction history
router.get('/', async (req, res, next) => {
  try {
    const transactions = await prisma.transaction.findMany({
      where: { userId: req.user.id },
      include: {
        wheel: {
          select: { id: true, entryFee: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({
      success: true,
      data: { transactions },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
