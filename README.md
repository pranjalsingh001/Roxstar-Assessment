# Spin Wheel Arena

A real-time multiplayer elimination spin wheel game built using Node.js, Express, Socket.IO, Prisma ORM, and React (Vite).

## Key Features
- **Stateless Authentication:** JWT token verification attached to REST calls and WebSockets.
- **ACID Transaction Ledgers:** Multi-model database locks handling entry deductions, splits, and winner payouts.
- **Fair Game Engine Shuffler:** Server-controlled Fisher-Yates array shuffles mapping 7-second elimination interval steps.
- **Interactive SVG Spin Wheel:** Custom vectors rendering slices for active players and performing target-deceleration rotations when players are eliminated.
- **Dynamic Admin Console:** Custom portal for entry pricing, pool splits, and manual game start/abort triggers.
- **Stale Game Crash Recovery:** Automatically identifies stuck active wheels on server reboot, issues total refunds, and restores pending lobbies.

---

## Technical Specifications
- **Backend:** Node.js, Express, Socket.IO, Prisma ORM, Zod, bcryptjs, jsonwebtoken
- **Database:** SQLite (local `dev.db` file)
- **Frontend:** React (Vite), Axios, Socket.IO Client, Vanilla HSL design CSS tokens
- **Aesthetic Theme:** Premium minimal light glassmorphism, clean light backgrounds, dynamic borders, and custom keyframe animations

---

## Getting Started

### 1. Prerequisites
- **Node.js** (v16.x or newer)
- **npm** (comes with Node.js)

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Copy the environment variables template and configure (a default `.env` is already configured for local testing):
   ```bash
   cp .env.example .env
   ```
4. Generate the Prisma database models and apply migrations (creates the SQLite database):
   ```bash
   npx prisma db push
   ```
5. Seed the database with default configurations, an admin account, and five test users:
   ```bash
   node src/seed.js
   ```
   *This provisions the following test accounts:*
   - **Admin:** `admin@spinwheel.com` / `admin123`
   - **Players:** `alice`, `bob`, `charlie`, `diana`, `eve` (all passwords are `password123`)
6. Start the server:
   ```bash
   npm run dev
   ```
   The backend server will run on `http://localhost:3001`.

### 3. Frontend Setup
1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The frontend application will run on `http://localhost:5173`.

---

## Evaluation & Verification (For Interviewers)

This repository includes a comprehensive set of testing utilities to verify every functional requirement and edge case live.

### 1. Automated Integration & Edge Case Test Suite
We built a custom automated integration test script that makes real HTTP calls against the active server and database to verify ACID compliance and safety limits.

**To run the automated tests:**
1. Make sure the backend server is running (`npm run dev` in the `backend` directory).
2. Open a terminal and run the test suite:
   ```bash
   cd backend
   node src/test_live_system.js
   ```
3. The script will output step-by-step assertions validating:
   * **Authentication & Handshakes:** Verifies token validation.
   * **Admin Privilege Guards:** Rejects non-admin lobby creations.
   * **Single Active Wheel Restriction:** Prevents concurrent lobby setups.
   * **Insufficient Coins Join Prevention:** Blocks players with low balances.
   * **ACID Split Ratios:** Validates accurate calculations of Winner (70%), Creator (20%), and Platform (10%) pools in the SQLite columns.
   * **Single Entry Constraints:** Enforces one registration per user per wheel.
   * **Minimum Participant Limit:** Ensures lobbies with `< 3` users cannot start.
   * **Random Elimination Shuffling:** Verifies randomized server-side Fisher-Yates shuffle order indices.
   * **Auto-Abort & Refund Safety:** Validates full atomic coin refunds when lobbies abort.

### 2. Manual Live Testing Walkthrough
To observe the real-time multiplayer coordination and visual graphics:
1. Open **Google Chrome** and go to [http://localhost:5173/](http://localhost:5173/).
2. Log in as the Admin:
   * **Email:** `admin@spinwheel.com`
   * **Password:** `admin123`
3. Click **"Admin Control"** in the navbar to open the settings console. Set an entry fee (e.g., `150` coins) and submit. This initializes the live spin wheel lobby.
4. Open a **Chrome Incognito tab** (or a separate browser like Firefox/Edge) and go to `http://localhost:5173/`.
5. Log in as a player:
   * **Email:** `alice@test.com` (Password: `password123`)
6. Click **"Pay Entry Fee & Join"**. Open another window or tab and log in as `bob@test.com` (`password123`) to join as the third player.
7. Return to the Admin window. You will see the player lists, cumulative coin pools, and balances sync in real-time via Socket.IO.
8. Click **"Force Start Game"** as Admin (or wait for the lobby countdown to expire).
9. Watch the live multiplayer game arena play out! An interactive SVG wheel spins, and players shake and dim out in a custom visual sequence every 7 seconds until the last player standing wins and the payouts are credited atomically to the database.

---

## Project Documentation
Detailed explanations of the code, security architectures, and interview preparation materials are available in the `docs/` folder:
1. **[Overview & Architecture](docs/overview_architecture.md):** Tech stack choices, sequencing diagrams, and file structures.
2. **[Code & Logic Breakdown](docs/code_breakdown.md):** In-depth guides to the transaction layers, shuffles, timers, and SVG mathematics.
3. **[Security & Production Guide](docs/auth_security_production.md):** JWT design, BCrypt setups, and enterprise architectural upgrades.
4. **[Interview & Resume Preparation](docs/interview_preparation.md):** Project pitch elevator statements, ATS bullets, and technical Q&As.
5. **[Context Package](docs/context_package.md):** Complete project summary blueprint sheet.
