# 1. Project Overview & Tech Stack

## Project Goal
The **Spin Wheel Multiplayer Arena** is a real-time multiplayer elimination game. Players join an active lobby by paying an entry fee, and the system auto-starts when a countdown timer expires (or when an admin triggers it manually). Once started, the system randomly eliminates one player every 7 seconds in a dramatic spinning animation until a single winner remains. The entry pool is split dynamically between the winner, the creator, and the platform using ACID-compliant transaction controls.

### Main Features
- **Lobby Phase & Auto-Start:** Real-time counter syncing across users. Automatic game start upon 3 min expiration if minimum participant threshold (3 users) is satisfied. Automatic abort and entry refund if requirements are not met.
- **Fair Eliminator Engine:** Shuffle sequence generated on the server using the Fisher-Yates randomization algorithm, eliminating client-side manipulation risk.
- **ACID Coin Distribution:** Atomic balance deductions, split calculations, winner payouts, and creator credit ledgers inside transaction statements to avoid partial state corruption.
- **Live State Broadcaster:** Real-time push updates mapping game status, eliminations, timer ticks, and winner cards to all players.
- **Admin Command Room:** Dedicated panel to start or abort games, configure pool ratios, and initialize entry fees.

---

## 2. Tech Stack Rationale

### Backend Engine: Node.js (Express)
- **What it is:** A lightweight JavaScript runtime environment using an event-driven, non-blocking I/O model.
- **Why we chose it:** Real-time gaming depends on concurrent connection handling. Node.js manages thousands of open WebSocket streams with a single thread using its event loop, preventing the massive memory overhead of multi-threaded frameworks like Java or Python (under Gunicorn).
- **Alternatives considered:** Python (FastAPI). While FastAPI offers excellent validation (Pydantic), scaling concurrent WebSockets in Python requires ASGI worker tuning and suffers from GIL constraints under high calculations.

### Real-Time Layer: Socket.IO
- **What it is:** A bi-directional, event-based communication library built on top of WebSockets.
- **Why we chose it:** WebSockets are stateful, but raw WebSockets lack connection heartbeats, automatic fallback to long-polling, and connection room groupings. Socket.IO provides "Rooms" out-of-the-box, allowing us to isolate game lobbies (e.g. `socket.join('wheel:id')`) easily.
- **Alternatives considered:** Raw WebSockets. Implementing custom heartbeat checks, reconnection buffers, and room multiplexing would introduce massive boilerplate and potential bugs.

### Database Layer: SQLite + Prisma ORM
- **What it is:** SQLite is a serverless relational database engine. Prisma is a type-safe object-relational mapper (ORM).
- **Why we chose it:** Since the system handles money/coins, **ACID transactions are non-negotiable**. Prisma gives us an elegant programmatic wrapper (`prisma.$transaction`) to lock user balances during join actions. SQLite keeps the developer experience simple with a single local file database (`dev.db`), removing PostgreSQL installation barriers for portfolio evaluators.
- **Alternatives considered:** MongoDB. MongoDB is document-based and lacks true transactional robustness across arbitrary models without configuring heavy replica sets.

### Frontend Interface: React (Vite)
- **What it is:** A component-based frontend framework paired with Vite, a high-performance build tool.
- **Why we chose it:** The game relies on reactive UI states (e.g., segments changing opacity, live rolling announcements, timers ticking down). React's virtual DOM handles high-frequency updates cleanly. Vite offers near-instant hot module replacement (HMR), keeping our feedback loops fast.

### Validation Layer: Zod
- **What it is:** A schema declaration and validation library.
- **Why we chose it:** We declare schemas in one place and validate requests at the HTTP entry boundary. Zod parses client-submitted numbers, emails, and bounds, shielding our database from malformed payloads.

---

## 3. Project Architecture

### Request Flow Diagram

```mermaid
sequenceDiagram
    participant Client as Client Browser
    participant Express as Express (HTTP REST)
    participant Socket as Socket.IO (WS)
    participant DB as SQLite Database

    %% User registration
    Client->>Express: POST /api/auth/register (Credentials)
    Express->>DB: Check uniqueness & save hashed password
    DB-->>Express: User record created
    Express-->>Client: JWT Token response

    %% Socket connection Handshake
    Client->>Socket: Connect Handshake with JWT token
    Socket->>Express: Verify JWT token signature
    Socket-->>Client: Connection authorized & user room bound

    %% Join Wheel Loop
    Client->>Express: POST /api/wheels/:id/join (requires Token)
    Express->>DB: [Transaction] Deduct entry fee + Allocate to pools
    DB-->>Express: Transaction committed
    Express->>Socket: Emit 'wheel:player-joined' to all clients
    Socket-->>Client: Real-time UI refresh (balance, participant list)
```

### Folder Architecture Tree

```
spin-wheel/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma          # Database schema models & relationships
│   ├── src/
│   │   ├── server.js              # Server entrypoint wiring Express, Socket.IO & recovery loops
│   │   ├── config/
│   │   │   └── database.js        # Singleton instance of PrismaClient
│   │   ├── middleware/
│   │   │   ├── auth.js            # JWT verification & req.user binding
│   │   │   └── adminOnly.js       # Authorization validation for admin credentials
│   │   ├── routes/
│   │   │   ├── auth.routes.js     # User registration, login, profile check
│   │   │   ├── wheel.routes.js    # Join, start, abort, create loops
│   │   │   └── config.routes.js   # Admin ratio tuning
│   │   ├── controllers/
│   │   │   ├── auth.controller.js # HTTP request handler for authentication
│   │   │   ├── wheel.controller.js# HTTP request handler for games
│   │   │   └── config.controller.js# HTTP controller for ratios
│   │   ├── services/
│   │   │   ├── auth.service.js    # Password crypt, JWT generation
│   │   │   ├── coin.service.js    # Atomic transaction ledger (Deduct, Payout, Refund)
│   │   │   └── wheel.service.js   # DB record updates, shuffles, completions
│   │   ├── game/
│   │   │   ├── GameEngine.js      # Timing intervals, elimination sequence, auto-starts
│   │   │   └── SocketManager.js   # Connection buffers, broadcast emitters, balance hooks
│   │   ├── validators/
│   │   │   └── schemas.js         # Zod schemas for input validation
│   │   └── utils/
│   │       ├── logger.js          # Timestamped output logger
│   │       └── errors.js          # Custom status-bound error types
│   ├── .env                       # App secret configuration parameters
│   └── package.json               # Backend script definitions
├── frontend/
│   ├── src/
│   │   ├── main.jsx               # Entrypoint mounting App component
│   │   ├── App.jsx                # Global router, guards, page routes
│   │   ├── index.css              # Light theme glassmorphism design system & SVG wheel styles
│   │   ├── api/
│   │   │   └── client.js          # Axios setup with interceptors for automatic JWT transmission
│   │   ├── context/
│   │   │   ├── AuthContext.jsx    # Authentication global state & logout handlers
│   │   │   └── SocketContext.jsx  # WS client connection singleton provider
│   │   ├── components/
│   │   │   ├── SpinWheel.jsx      # High performance SVG wheel mapping & rotation triggers
│   │   │   ├── PlayerList.jsx     # Side board displaying participant statuses
│   │   │   └── GameStatus.jsx     # Metrics dashboard (fee, pools, timers)
│   │   └── pages/
│   │       ├── LoginPage.jsx      # User login panel
│   │       ├── RegisterPage.jsx   # Registration form
│   │       ├── LobbyPage.jsx      # Dashboard listing history, ledger & active room
│   │       ├── GamePage.jsx       # Live game arena
│   │       └── AdminPage.jsx      # Control console
│   └── package.json               # Frontend dependencies list
└── README.md                      # Build, seeding & verification guides
```
