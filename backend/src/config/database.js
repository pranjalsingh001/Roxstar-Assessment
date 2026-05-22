// ============================================
// DATABASE CLIENT (Singleton Pattern)
// ============================================
// WHY SINGLETON?
// Prisma creates a connection pool to the database.
// If we created a new PrismaClient() in every file, we'd
// exhaust database connections. The singleton pattern ensures
// only ONE client instance exists across the entire app.
//
// This is one of the most common patterns in backend development.
// You'll see it in every production Node.js app.

const { PrismaClient } = require('@prisma/client');

// Create a single instance
const prisma = new PrismaClient({
  // Log queries in development for debugging
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

module.exports = prisma;
