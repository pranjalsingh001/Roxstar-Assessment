// ============================================
// SEED SCRIPT
// ============================================
// Populates the database with initial data:
// - Default admin user (admin@spinwheel.com / admin123)
// - Default game configuration (70/20/10 split)
// - A few test users
//
// WHY SEED SCRIPTS?
// When you clone the project, the database is empty.
// Seeds give you working data to test with immediately.
// Every production app has seed scripts.
//
// RUN: npm run db:seed

require('dotenv').config();

const bcrypt = require('bcryptjs');
const prisma = require('./config/database');
const logger = require('./utils/logger');

async function seed() {
  logger.info('Seed', 'Starting database seed...');

  try {
    // ============================================
    // 1. Create Admin User
    // ============================================
    const adminPassword = await bcrypt.hash('admin123', 10);
    const admin = await prisma.user.upsert({
      where: { email: 'admin@spinwheel.com' },
      update: {},
      create: {
        username: 'admin',
        email: 'admin@spinwheel.com',
        passwordHash: adminPassword,
        coins: 5000,
        role: 'admin',
      },
    });
    logger.info('Seed', `Admin user created: ${admin.username} (${admin.email})`);

    // ============================================
    // 2. Create Test Users
    // ============================================
    const testUsers = [
      { username: 'alice', email: 'alice@test.com' },
      { username: 'bob', email: 'bob@test.com' },
      { username: 'charlie', email: 'charlie@test.com' },
      { username: 'diana', email: 'diana@test.com' },
      { username: 'eve', email: 'eve@test.com' },
    ];

    const userPassword = await bcrypt.hash('password123', 10);

    for (const userData of testUsers) {
      const user = await prisma.user.upsert({
        where: { email: userData.email },
        update: {},
        create: {
          username: userData.username,
          email: userData.email,
          passwordHash: userPassword,
          coins: 1000,
          role: 'user',
        },
      });
      logger.info('Seed', `Test user created: ${user.username} (${user.email})`);
    }

    // ============================================
    // 3. Create Default Game Configuration
    // ============================================
    const configs = [
      {
        key: 'winner_pool_pct',
        value: '70',
        description: 'Percentage of entry fee allocated to the winner pool',
      },
      {
        key: 'admin_pool_pct',
        value: '20',
        description: 'Percentage of entry fee allocated to the admin/owner pool',
      },
      {
        key: 'app_pool_pct',
        value: '10',
        description: 'Percentage of entry fee allocated to the app/platform pool',
      },
    ];

    for (const config of configs) {
      await prisma.gameConfig.upsert({
        where: { key: config.key },
        update: {},
        create: config,
      });
      logger.info('Seed', `Config set: ${config.key} = ${config.value}%`);
    }

    // ============================================
    // Summary
    // ============================================
    logger.info('Seed', '');
    logger.info('Seed', '✅ Database seeded successfully!');
    logger.info('Seed', '');
    logger.info('Seed', '📋 Test Accounts:');
    logger.info('Seed', '  Admin: admin@spinwheel.com / admin123 (5000 coins)');
    logger.info('Seed', '  Users: alice@test.com / password123 (1000 coins each)');
    logger.info('Seed', '         bob@test.com / password123');
    logger.info('Seed', '         charlie@test.com / password123');
    logger.info('Seed', '         diana@test.com / password123');
    logger.info('Seed', '         eve@test.com / password123');
    logger.info('Seed', '');
    logger.info('Seed', '🎰 Pool Distribution: 70% Winner / 20% Admin / 10% App');

  } catch (error) {
    logger.error('Seed', 'Seeding failed', { error: error.message });
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
