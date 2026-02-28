# NFT Marketplace - Startup Guide

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│               Solana NFT Marketplace                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Frontend (Next.js)          Backend (Express.js)       │
│  Port 3000                   Port 8080                  │
│       ↔                            ↔                    │
│       └────────────────────────────┘                    │
│                    ↓                                     │
│         PostgreSQL Database (Port 5432)                 │
│         Stores metadata & ownership                     │
│                    ↓                                     │
│  Solana Test Validator (Port 8899)                      │
│  On-chain SPL tokens & transactions                     │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

## What Gets Stored Where

| Data | Location | Reason |
|------|----------|--------|
| **Mint Address** (SPL Token ID) | Solana Blockchain | Proof of ownership |
| **NFT Name, Description, Image** | PostgreSQL | Searchable metadata |
| **Listing Status & Price** | PostgreSQL | Fast queries |
| **Ownership History** | PostgreSQL | Transfer tracking |
| **Wallet Transactions** | Solana Blockchain | Immutable record |

## Manual Startup - Step by Step

### Prerequisites
- Docker Desktop installed
- Node.js 18+ installed
- Solana CLI installed

### Step 1: Start Docker Database

```bash
cd /Users/laylaabdulla/nft-marketplace
docker compose up -d
```

Wait 2-3 seconds for container to be healthy.

**Check it's running:**
```bash
docker ps | grep nft-marketplace
```

Should show:
```
nft-marketplace-db    postgres:15-alpine    Up (healthy)    0.0.0.0:5432->5432/tcp
```

### Step 2: Start Solana Test Validator

Open a **new terminal**:

```bash
cd /Users/laylaabdulla/nft-marketplace
solana-test-validator
```

Wait for output like:
```
Ledger location: /Users/laylaabdulla/.local/share/solana/test-ledger
Listening on localhost:8899
```

**Leave this running** - don't close the terminal.

### Step 3: Start Backend Server

Open a **new terminal**:

```bash
cd /Users/laylaabdulla/nft-marketplace/backend
npm run dev
# or for production
npm start
```

Wait for:
```
✅ Server running on http://localhost:8080
```

**Leave this running** - don't close the terminal.

### Step 4: Start Frontend App

Open a **new terminal**:

```bash
cd /Users/laylaabdulla/nft-marketplace/frontend
npm run dev
```

Wait for:
```
- ready started server on 0.0.0.0:3000, url: http://localhost:3000
```

**Open browser and go to:** http://localhost:3000

---

## Quick Reference

| Service | Port | Command | Terminal |
|---------|------|---------|----------|
| PostgreSQL | 5432 | `docker compose up -d` | Main terminal |
| Solana Validator | 8899 | `solana-test-validator` | Terminal 2 |
| Backend | 8080 | `npm run dev` (in backend/) | Terminal 3 |
| Frontend | 3000 | `npm run dev` (in frontend/) | Terminal 4 |

---

## Shutdown (Proper cleanup)

When you're done, shut down in **reverse order**:

1. **Frontend** - Press `Ctrl+C` in Terminal 4
2. **Backend** - Press `Ctrl+C` in Terminal 3
3. **Validator** - Press `Ctrl+C` in Terminal 2
4. **Docker** - In main terminal:
   ```bash
   docker compose down
   ```

---

## Data Persistence

✅ **Your NFTs will persist** because:
- PostgreSQL data stored in Docker volume
- Volume survives container shutdown
- Just restart Docker and `docker compose up -d`

❌ **Data only lost if you run:**
```bash
docker compose down -v  # -v flag deletes volumes
```

---

## Troubleshooting

### NFTs not showing?
```bash
# Check database connection
curl http://localhost:8080/api/nfts | jq '.data.nfts | length'
# Should return a number > 0
```

### Backend can't connect to database?
```bash
# Verify Docker is healthy
docker ps | grep nft-marketplace

# If not healthy, restart
docker compose restart
```

### Port already in use?
```bash
# Kill process on port
lsof -i :3000     # frontend
lsof -i :8080     # backend
lsof -i :8899     # validator
lsof -i :5432     # postgres

# Then kill by PID
kill -9 <PID>
```

---

## Next Steps

1. ✅ Start all 4 services using this guide
2. 🔄 Mint an NFT via http://localhost:3000/mint
3. 🔍 View it on http://localhost:3000/explore
4. 💰 List it for sale
5. 🛒 Buy it with another wallet (or same wallet for testing)
6. 📊 Check Portfolio page
7. ✨ Commit when everything works!
