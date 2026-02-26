# Quick Start: PostgreSQL + Prisma Setup

## 📋 Prerequisites

- Node.js 16+ installed
- Docker & Docker Compose installed  
- Solana local validator running (or using devnet RPC)

## ⚡ 5-Minute Setup

### 1️⃣ Start PostgreSQL Database

```bash
cd /Users/laylaabdulla/nft-marketplace

# Start containers
docker-compose up -d

# Verify (should show "healthy")
docker-compose ps
```

### 2️⃣ Install Dependencies

```bash
cd backend
npm install
```

### 3️⃣ Setup Database Schema

```bash
npm run prisma:migrate
```

This creates all tables needed:
- `NFT` - Stores NFT metadata
- `Listing` - For NFTs listed for sale
- `Purchase` - Tracks completed sales
- `Transfer` - Records NFT transfers

### 4️⃣ Start Backend

```bash
npm run dev
```

Expected output:
```
📦 Starting NFT Marketplace Backend...

✅ Database connected successfully (PostgreSQL)
🔗 Solana connection established: http://127.0.0.1:8899
✅ Metaplex initialized for on-chain minting
✅ Server running on http://localhost:8080
```

### 5️⃣ Test It Works

```bash
# In another terminal
curl http://localhost:8080/health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2026-02-26T12:00:00.000Z"
}
```

## 🎨 Create Your First NFT

```bash
curl -X POST http://localhost:8080/api/nfts/mint \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My First NFT",
    "description": "Testing the marketplace",
    "owner": "HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG",
    "image": "https://arweave.net/example.jpg"
  }'
```

You'll get a temporary mint ID to test without Solana tokens.

## 💾 View Database

### Option A: Prisma Studio
```bash
npm run prisma:studio
# Opens at http://localhost:5555
```

### Option B: pgAdmin Web UI
- Go to: http://localhost:5050
- Email: `admin@nft.local`
- Password: `admin`

## 🛑 Stop Everything

```bash
# Stop backend
# Press Ctrl+C in the terminal

# Stop PostgreSQL
cd /Users/laylaabdulla/nft-marketplace
docker-compose down
```

## 🚀 Enable Real On-Chain Minting

Once ready to mint real NFTs on Solana:

```bash
# Fund keypair with SOL
solana airdrop 5 9xYzAB1234...

# Check balance
solana balance 9xYzAB1234...

# Next mint will create real NFT on Solana!
```

## 📚 Next Steps

1. **Update Frontend**: Connect mint endpoint to UI
2. **Test Minting Flow**: Create NFT → See in /explore
3. **Test Listings**: Create listing → Test purchase flow
4. **Deploy**: Use Railway, Render, or AWS for production

## ❓ Troubleshooting

**Docker not running?**
```bash
# Open Docker Desktop app on Mac/Windows
# Or: sudo systemctl start docker (Linux)
```

**Port already in use?**
```bash
# Change in docker-compose.yml and .env
PORT=8081  # For backend
# And 5432 or 5050 for database ports
```

**Database migrations failing?**
```bash
# Reset everything (WARNING: Deletes all data)
npm run prisma:reset
```

## 📖 Full Documentation

See [backend/README.md](backend/README.md) for complete setup and API documentation.
