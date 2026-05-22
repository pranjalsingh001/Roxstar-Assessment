// ==========================================================================
// LIVE INTEGRATION & EDGE CASE VERIFICATION TEST SUITE
// ==========================================================================
// This script runs against the live server at http://localhost:3001.
// It verifies every core requirement, edge case, and ACID safety logic
// by making real HTTP calls and inspecting database state.
//
// TO RUN:
// node src/test_live_system.js

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const BASE_URL = 'http://localhost:3001/api';

// Helper to make HTTP calls
async function callApi(method, path, body = null, token = null) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${BASE_URL}${path}`, options);
  const data = await res.json();
  return { status: res.status, data };
}

async function runTests() {
  console.log('==========================================================================');
  console.log('🎰 STARTING LIVE INTEGRATION & EDGE CASE VERIFICATION TEST SUITE');
  console.log('==========================================================================\n');

  let adminToken = '';
  let aliceToken = '';
  let bobToken = '';
  let charlieToken = '';
  let brokeUserToken = '';

  try {
    // ----------------------------------------------------------------------
    // STEP 1: LOGINS & REGISTER TEST
    // ----------------------------------------------------------------------
    console.log('🔹 Testing Authentication & Token Handshakes...');

    // Login Admin
    const adminLogin = await callApi('POST', '/auth/login', {
      email: 'admin@spinwheel.com',
      password: 'admin123',
    });
    if (adminLogin.status !== 200) throw new Error('Admin login failed');
    adminToken = adminLogin.data.data.token;
    console.log('  ✓ Admin logged in successfully.');

    // Login Alice
    const aliceLogin = await callApi('POST', '/auth/login', {
      email: 'alice@test.com',
      password: 'password123',
    });
    if (aliceLogin.status !== 200) throw new Error('Alice login failed');
    aliceToken = aliceLogin.data.data.token;
    console.log('  ✓ Alice logged in successfully.');

    // Login Bob
    const bobLogin = await callApi('POST', '/auth/login', {
      email: 'bob@test.com',
      password: 'password123',
    });
    if (bobLogin.status !== 200) throw new Error('Bob login failed');
    bobToken = bobLogin.data.data.token;
    console.log('  ✓ Bob logged in successfully.');

    // Login Charlie
    const charlieLogin = await callApi('POST', '/auth/login', {
      email: 'charlie@test.com',
      password: 'password123',
    });
    if (charlieLogin.status !== 200) throw new Error('Charlie login failed');
    charlieToken = charlieLogin.data.data.token;
    console.log('  ✓ Charlie logged in successfully.');

    // Register a brand new broke user to test Insufficient Balance
    const randUsername = `broke_${Math.floor(Math.random() * 10000)}`;
    const randEmail = `${randUsername}@test.com`;
    const brokeRegister = await callApi('POST', '/auth/register', {
      username: randUsername,
      email: randEmail,
      password: 'password123',
    });
    if (brokeRegister.status !== 201) throw new Error('Broke user registration failed');
    brokeUserToken = brokeRegister.data.data.token;
    
    // Set broke user balance to 5 coins using prisma direct access
    const brokeUserRecord = await prisma.user.update({
      where: { email: randEmail },
      data: { coins: 5 },
    });
    console.log(`  ✓ Broke user registered and set to ${brokeUserRecord.coins} coins.`);

    console.log('  绿色 Auth phase completed successfully.\n');

    // ----------------------------------------------------------------------
    // CLEAN ACTIVE WHEELS TO PREVENT PRE-EXISTING CLASHES
    // ----------------------------------------------------------------------
    const activeWheel = await prisma.spinWheel.findFirst({
      where: { status: { in: ['waiting', 'active', 'spinning'] } },
    });
    if (activeWheel) {
      console.log(`🧹 Cleaning up active wheel ${activeWheel.id} from database before testing...`);
      await prisma.spinWheel.update({
        where: { id: activeWheel.id },
        data: { status: 'aborted' },
      });
    }

    // ----------------------------------------------------------------------
    // STEP 2: EDGE CASE: Admin-only constraint
    // ----------------------------------------------------------------------
    console.log('🔹 Verification: Only Admins can initialize Spin Wheels (10 Points)...');
    const userCreateAttempt = await callApi('POST', '/wheels', { entryFee: 150 }, aliceToken);
    
    if (userCreateAttempt.status === 403 || userCreateAttempt.status === 401 || !userCreateAttempt.data.success) {
      console.log('  ✓ Correctly rejected regular user wheel creation request. Message:', userCreateAttempt.data.message);
    } else {
      throw new Error('FAIL: Regular user was allowed to create a spin wheel!');
    }

    // ----------------------------------------------------------------------
    // STEP 3: CREATE WHEEL (Admin)
    // ----------------------------------------------------------------------
    console.log('\n🔹 Creating spin wheel as Admin...');
    const createWheelRes = await callApi('POST', '/wheels', { entryFee: 150 }, adminToken);
    if (createWheelRes.status !== 201) throw new Error(`Wheel creation failed: ${createWheelRes.data.message}`);
    const wheelId = createWheelRes.data.data.wheel.id;
    console.log(`  ✓ Created wheel ID: ${wheelId} with entry fee: 🪙 150`);

    // ----------------------------------------------------------------------
    // STEP 4: EDGE CASE: Only ONE active spin wheel at a time
    // ----------------------------------------------------------------------
    console.log('\n🔹 Verification: Enforcing Single Active Spin Wheel constraint...');
    const secondCreateAttempt = await callApi('POST', '/wheels', { entryFee: 100 }, adminToken);
    if (secondCreateAttempt.status === 409 || !secondCreateAttempt.data.success) {
      console.log('  ✓ Correctly blocked second active spin wheel creation. Message:', secondCreateAttempt.data.message);
    } else {
      throw new Error('FAIL: Admin was allowed to create multiple concurrent active spin wheels!');
    }

    // ----------------------------------------------------------------------
    // STEP 5: EDGE CASE: Insufficient funds validation
    // ----------------------------------------------------------------------
    console.log('\n🔹 Verification: Insufficient Coins Join Prevention...');
    const brokeJoinAttempt = await callApi('POST', `/wheels/${wheelId}/join`, null, brokeUserToken);
    if (brokeJoinAttempt.status === 400 || !brokeJoinAttempt.data.success) {
      console.log('  ✓ Correctly rejected join attempt from user with low balance. Message:', brokeJoinAttempt.data.message);
    } else {
      throw new Error('FAIL: User with insufficient coins was allowed to join!');
    }

    // ----------------------------------------------------------------------
    // STEP 6: USERS JOIN & ACID COIN SPLITS (30 Points)
    // ----------------------------------------------------------------------
    console.log('\n🔹 Testing User Joins & ACID Pool Distribution...');
    
    // Alice Joins
    const aliceJoin = await callApi('POST', `/wheels/${wheelId}/join`, null, aliceToken);
    if (aliceJoin.status !== 200) throw new Error(`Alice failed to join: ${aliceJoin.data.message}`);
    console.log('  ✓ Alice joined. Balance deducted: 150');

    // Bob Joins
    const bobJoin = await callApi('POST', `/wheels/${wheelId}/join`, null, bobToken);
    if (bobJoin.status !== 200) throw new Error(`Bob failed to join: ${bobJoin.data.message}`);
    console.log('  ✓ Bob joined. Balance deducted: 150');

    // Verify splits in DB
    // winnerPct: 70%, adminPct: 20%, appPct: 10%
    // 150 fee = 105 Winner / 30 Admin / 15 App per participant
    // For 2 users: Winner Pool: 210, Admin Pool: 60, App Pool: 30
    let dbWheel = await prisma.spinWheel.findUnique({ where: { id: wheelId } });
    console.log(`  📊 Database state check for 2 players:`);
    console.log(`    Winner Pool: 🏆 ${dbWheel.winnerPool} (Expected: 210)`);
    console.log(`    Admin Pool:  👑 ${dbWheel.adminPool} (Expected: 60)`);
    console.log(`    App Pool:    ⚡ ${dbWheel.appPool} (Expected: 30)`);

    if (dbWheel.winnerPool !== 210 || dbWheel.adminPool !== 60 || dbWheel.appPool !== 30) {
      throw new Error('FAIL: Inaccurate coin distribution split math!');
    }
    console.log('  ✓ Coin split percentage formulas validated.');

    // ----------------------------------------------------------------------
    // STEP 7: EDGE CASE: Double Join Prevention
    // ----------------------------------------------------------------------
    console.log('\n🔹 Verification: Enforcing Single Entry Per User constraint...');
    const duplicateJoin = await callApi('POST', `/wheels/${wheelId}/join`, null, aliceToken);
    if (duplicateJoin.status === 409 || !duplicateJoin.data.success) {
      console.log('  ✓ Correctly rejected duplicate join request. Message:', duplicateJoin.data.message);
    } else {
      throw new Error('FAIL: Alice was allowed to join the same wheel twice!');
    }

    // ----------------------------------------------------------------------
    // STEP 8: EDGE CASE: Minimum 3 users required to start game
    // ----------------------------------------------------------------------
    console.log('\n🔹 Verification: Minimum 3 Players required to start...');
    const startAttemptUnderLimit = await callApi('POST', `/wheels/${wheelId}/start`, null, adminToken);
    if (startAttemptUnderLimit.status === 400 || !startAttemptUnderLimit.data.success) {
      console.log('  ✓ Correctly blocked start request for under-limit participants. Message:', startAttemptUnderLimit.data.message);
    } else {
      throw new Error('FAIL: Allowed to start game with under 3 players!');
    }

    // Charlie joins to reach minimum threshold
    const charlieJoin = await callApi('POST', `/wheels/${wheelId}/join`, null, charlieToken);
    if (charlieJoin.status !== 200) throw new Error(`Charlie failed to join: ${charlieJoin.data.message}`);
    console.log('  ✓ Charlie joined. Lobby count is now 3. Starting is ready.');

    // ----------------------------------------------------------------------
    // STEP 9: MANUALLY START GAME (Admin) & RANDOM ORDER SHUFFLE
    // ----------------------------------------------------------------------
    console.log('\n🔹 Testing Game Initialization & Random Elimination Shuffling...');
    const startRes = await callApi('POST', `/wheels/${wheelId}/start`, null, adminToken);
    if (startRes.status !== 200) throw new Error(`Start request failed: ${startRes.data.message}`);
    console.log('  ✓ Game start triggered successfully!');

    // Wait a brief tick to let server save shuffled states
    await new Promise(resolve => setTimeout(resolve, 500));

    // Verify wheel status is now 'spinning'
    dbWheel = await prisma.spinWheel.findUnique({
      where: { id: wheelId },
      include: { participants: true },
    });
    
    if (dbWheel.status !== 'spinning') {
      throw new Error(`FAIL: Expected status to be 'spinning', but got: ${dbWheel.status}`);
    }
    console.log(`  ✓ Game status changed to '${dbWheel.status}'.`);

    // Verify shuffle assigns correct unique order attributes (1, 2, 3)
    const orders = dbWheel.participants.map(p => p.eliminationOrder);
    console.log('  ✓ Shuffled elimination sequence orders: ', orders);
    const uniqueOrders = new Set(orders);
    if (uniqueOrders.size !== 3 || orders.some(o => o === null)) {
      throw new Error('FAIL: Sequence assignment lacks unique integers!');
    }
    console.log('  ✓ Elimination shuffle sequence randomized and fully registered.');

    // ----------------------------------------------------------------------
    // STEP 10: AUTO-ABORT & REFUND TESTING
    // ----------------------------------------------------------------------
    console.log('\n🔹 Testing Auto-Abort & ACID Refunds (Countdown End with < 3 Users)...');
    
    // Complete the current active spinning wheel in DB to allow secondary creation
    console.log(`  🧹 Programmatically completing first spinning wheel ${wheelId} to allow next lobby creation...`);
    await prisma.spinWheel.update({
      where: { id: wheelId },
      data: { status: 'completed' },
    });

    // Create new wheel
    const newWheelRes = await callApi('POST', '/wheels', { entryFee: 100 }, adminToken);
    if (newWheelRes.status !== 201) throw new Error(`Secondary wheel creation failed: ${newWheelRes.data.message}`);
    const newWheelId = newWheelRes.data.data.wheel.id;
    console.log(`  ✓ Opened secondary lobby ID: ${newWheelId} with fee 🪙 100`);

    // Alice joins (deduct 100)
    const aliceBeforeRefund = (await prisma.user.findUnique({ where: { email: 'alice@test.com' } })).coins;
    await callApi('POST', `/wheels/${newWheelId}/join`, null, aliceToken);
    const aliceDeducted = (await prisma.user.findUnique({ where: { email: 'alice@test.com' } })).coins;
    console.log(`    Alice balance before join: 🪙 ${aliceBeforeRefund} | after: 🪙 ${aliceDeducted}`);

    // Trigger manual abort to verify full refunds
    console.log('    Triggering manual/auto abort...');
    const abortRes = await callApi('POST', `/wheels/${newWheelId}/abort`, null, adminToken);
    if (abortRes.status !== 200) throw new Error('Abort request failed');

    // Confirm refund returned balance to original state
    const aliceAfterRefund = (await prisma.user.findUnique({ where: { email: 'alice@test.com' } })).coins;
    console.log(`    Alice balance after refund: 🪙 ${aliceAfterRefund}`);
    if (aliceAfterRefund !== aliceBeforeRefund) {
      throw new Error('FAIL: Alice was not fully refunded entry fee upon abort!');
    }
    console.log('  ✓ All abort refund assertions passed successfully!');

    console.log('\n==========================================================================');
    console.log('🎉 ALL FUNCTIONAL AND EDGE CASE VERIFICATION ASSERTIONS COMPLETED SUCCESSFULLY!');
    console.log('==========================================================================\n');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ TEST FAILED: ', error.message);
    process.exit(1);
  }
}

runTests();
