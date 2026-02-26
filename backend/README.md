# NFT Marketplace Backend - TypeScript + PostgreSQL + Prisma

## 🎯 What We've Built

A production-ready NFT marketplace backend with:
- ✅ **TypeScript** with strict type safety
- ✅ **PostgreSQL** database (running in Docker)
- ✅ **Prisma ORM** for type-safe database access
- ✅ **Docker Compose** for reproducible database setup
- ✅ **Service/Controller pattern** - proper separation of concerns
- ✅ **Solana + Metaplex integration** for real on-chain minting
- ✅ **Express REST API** with error handling middleware
- ✅ **Automatic migrations** with Prisma

## 📚 Architecture Overview

### Technology Stack
```
Express.js (REST API) 
    ↓
Controllers (Route Handlers)
    ↓
Services (Business Logic)
    ↓
Prisma ORM (Type-Safe Database Access)
    ↓
PostgreSQL (Persistent Data)
    ↓
Docker Compose (Local Development Database)
```

### Database Schema
Four core tables managed by Prisma:
- **NFT** - Stores metadata, images, temp/on-chain status
- **Listing** - Active NFT listings for sale
- **Purchase** - Purchase history and transactions
- **Transfer** - On-chain transfer history

## 📁 Project Structure

```
backend/
├── src/
│   ├── config/
│   │   ├── database.ts          # PrismaClient initialization
│   │   └── solana.ts            # Solana + Metaplex config
│   ├── controllers/
│   │   └── nft.controller.ts    # Express route handlers
│   ├── services/
│   │   └── nft.service.ts       # Business logic using Prisma
│   ├── routes/
│   │   └── index.ts             # Express route definitions
│   ├── types/
│   │   └── index.ts             # TypeScript types
│   ├── middleware/              # Express middleware
│   │   └── errorHandler.ts
│   └── index.ts                 # Server entry point
│
├── prisma/
│   ├── schema.prisma            # ⭐ Database schema (defines tables)
│   └── migrations/              # Auto-generated SQL migrations
│       └── 20260226120245_init/
│           └── migration.sql    # Create NFT, Listing, Purchase, Transfer
│
├── .env                         # Environment variables ⚠️ Git ignored
├── .env.example                 # Template for .env file
├── docker-compose.yml           # PostgreSQL + pgAdmin setup
├── tsconfig.json                # TypeScript configuration
├── package.json                 # Node dependencies & npm scripts
└── README.md                    # This file
```

### Key Files Explained

**`prisma/schema.prisma`** - Database schema definition
```prisma
model NFT {
  id          String   @id @default(cuid())
  mintAddress String   @unique
  name        String
  owner       String
  image       String?
  attributes  Json?
  isTemporary Boolean  @default(false)
  // ... more fields
}
```

**`src/services/nft.service.ts`** - Type-safe database operations
```typescript
// Prisma provides full type safety
const nft = await this.prisma.nFT.create({
  data: { name, owner, mintAddress }
});

const allNfts = await this.prisma.nFT.findMany({
  where: { owner }
});
```

**`src/config/database.ts`** - Database initialization
```typescript
export const getDatabase = () => {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient();
  }
  return prismaInstance;
};
```

## 📜 Available npm Scripts

```bash
# Development
npm run dev                      # Start with hot reload

# Building
npm run build                    # Compile TypeScript to JavaScript
npm start                        # Run compiled JavaScript

# Database (Prisma)
npm run prisma:migrate           # Create and apply migrations
npm run prisma:generate          # Generate Prisma Client
npm run prisma:studio            # Open Prisma Studio GUI
npm run prisma:reset             # Reset database (⚠️ deletes data)

# Code Quality
npm run lint                      # Check code style with ESLint
npm run format                    # Format code with Prettier

# Seeding (optional)
npm run seed                      # Populate database with test data
```

## 🚀 Quick Start (5 Minutes)

### Prerequisites
- Node.js 16+ and npm
- Docker & Docker Compose installed
- Solana CLI (optional, for on-chain minting)

### Step 1: Start PostgreSQL Database

```bash
# From project root (nft-marketplace/)
docker-compose up -d

# Verify it's running
docker-compose ps
```

Expected output:
```
NAME                    STATUS
nft-marketplace-db      Up (healthy)
nft-marketplace-pgadmin Up
```

### Step 2: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 3: Apply Database Schema

```bash
npm run prisma:migrate
```

This creates all tables (NFT, Listing, Purchase, Transfer) in PostgreSQL.

### Step 4: Start Backend Server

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
🔗 API: http://localhost:8080/api
💚 Health: http://localhost:8080/health
```

### ✅ Verify Everything Works

```bash
# Health check
curl http://localhost:8080/health

# Create test NFT
curl -X POST http://localhost:8080/api/nfts/mint \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test NFT",
    "description": "Verify backend is working",
    "owner": "HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG",
    "image": "https://example.com/image.png"
  }'

# Get all NFTs
curl "http://localhost:8080/api/nfts?limit=5"
```

---

## 🏗️ Detailed Setup Instructions

### Architecture Decision: PostgreSQL + Prisma

**Why we switched from SQLite:**
- ✅ **Production-ready** - Multi-user safe, ACID compliant
- ✅ **Scalable** - Handles millions of records
- ✅ **Type-safe** - Prisma generates TypeScript types from schema
- ✅ **Migrations** - Version control for database schema
- ✅ **Easy local dev** - Docker Compose setup in seconds

### Step 1: Install Dependencies

```bash
cd backend
npm install
```

**What gets installed:**
- `@prisma/client` - Prisma ORM client
- `express`, `cors`, `dotenv` - Server dependencies
- `@solana/web3.js`, `@metaplex-foundation/js` - Blockchain libraries
- `ts-node-dev` - Development with auto-reload
- TypeScript, ESLint, Prettier - Tool chain

### Step 2: Start PostgreSQL + pgAdmin (Docker)

```bash
# From project root
cd ..
docker-compose up -d
```

**What starts:**
- **PostgreSQL 15** on `localhost:5432`
  - User: `nftuser`
  - Password: `nftpassword`
  - Database: `nft_marketplace`
- **pgAdmin 4** on `http://localhost:5050`
  - Email: `admin@nft.local`
  - Password: `admin`

**Verify database is ready:**
```bash
docker-compose logs postgres | tail -10
# Should show: "database system is ready to accept connections"
```

### Step 3: Create Database Schema with Prisma

```bash
cd backend
npm run prisma:migrate
```

**What happens:**
1. Reads `prisma/schema.prisma` (defines NFT, Listing, Purchase, Transfer tables)
2. Generates migration SQL file in `prisma/migrations/`
3. Applies schema to PostgreSQL
4. Creates `_prisma_migrations` table to track applied migrations

**Verify tables were created:**
```bash
docker exec nft-marketplace-db psql -U nftuser -d nft_marketplace -c "\dt"
```

Should show:
```
          List of relations
 Schema |       Name        | Type  | Owner
--------+-------------------+-------+--------
 public | NFT               | table | nftuser
 public | Listing           | table | nftuser
 public | Purchase          | table | nftuser
 public | Transfer          | table | nftuser
 public | _prisma_migrations| table | nftuser
```

### Step 4: Start the Backend Server

**Development mode (with hot reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm run build
npm start
```

### Step 5: Test the API

The server should be running on `http://localhost:8080`
🔗 Solana connection established: http://127.0.0.1:8899
✅ Metaplex initialized for on-chain minting
✅ Server running on http://localhost:8080
```

## 📡 API Endpoints

### NFTs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /health | Health check |
| GET | /api/nfts | Get all NFTs |
| GET | /api/nfts/:mintAddress | Get NFT details |
| POST | /api/nfts/mint | Create NFT |
| POST | /api/nfts/submit | Submit existing NFT |

### Listings

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/listings | Get active listings |
| POST | /api/listings | Create listing |
| DELETE | /api/listings/:listingId | Cancel listing |
| POST | /api/listings/:listingId/buy | Complete purchase |

## 📊 Database Management

### View Data with Prisma Studio

Interactive GUI for viewing and editing database records:

```bash
npm run prisma:studio
# Opens at http://localhost:5555
```

### Inspect with pgAdmin Web UI

Visit `http://localhost:5050`
- Right-click `postgres` server → Properties
- Connection: `nft-marketplace-db` (Docker service name)
- Username: `nftuser`
- Password: `nftpassword`

Browse tables, run queries, export data.

### Command Line Access

```bash
# Connect to database
docker exec nft-marketplace-db psql -U nftuser -d nft_marketplace

# Example queries
SELECT * FROM "NFT";
SELECT * FROM "Listing" WHERE "isActive" = true;
SELECT COUNT(*) FROM "NFT";

# Exit
\q
```

### Create New Migrations

After modifying `prisma/schema.prisma`:

```bash
# Create and apply migration
npm run prisma:migrate -- --name describe_your_change

# Example: Adding a new field
# Edit prisma/schema.prisma
npm run prisma:migrate -- --name add_rating_field
```

### Reset Database (⚠️ WARNING: Deletes All Data)

```bash
npm run prisma:reset
```

This will:
1. Drop all tables
2. Re-run all migrations
3. Seed initial data (if seed.ts exists)

### Database Backup

```bash
# Backup to file
docker exec nft-marketplace-db pg_dump -U nftuser nft_marketplace > backup.sql

# Restore from file
docker exec -i nft-marketplace-db psql -U nftuser -d nft_marketplace < backup.sql
```

## 🧪 Testing & Validation

### Test Health Check
```bash
curl http://localhost:8080/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2026-02-26T12:00:00.000Z"
}
```

### Create NFT (Start with Temporary)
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

Expected response (Temporary):
```json
{
  "success": true,
  "message": "✅ NFT created (temporary local ID)...",
  "data": {
    "mintAddress": "temp_1708934434707_abc123def",
    "isTemporary": true
  }
}
```

### Get All NFTs
```bash
curl "http://localhost:8080/api/nfts?page=1&limit=12"
```

Expected response:
```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "id": "clu1a2b3c4d5e6f7g8h9i0j1k2",
        "mintAddress": "temp_1708934434707_abc123def",
        "name": "My First NFT",
        "description": "Testing the marketplace",
        "owner": "HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG",
        "image": "https://arweave.net/example.jpg",
        "isTemporary": true,
        "createdAt": "2026-02-26T12:00:00.000Z",
        "updatedAt": "2026-02-26T12:00:00.000Z"
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 12,
    "pages": 1
  }
}
```

## 🔧 Real On-Chain Minting

### Why Temporary IDs?

Current setup creates **temporary local IDs** to:
- ✅ Test without Solana tokens
- ✅ Develop without blockchain costs
- ✅ Support offline minting

### Enable Real On-Chain Minting

**Step 1: Fund the Mint Keypair**

When you first start minting, check logs for keypair address:
```
⚠️  New mint keypair created!
📍 Fund this address with SOL: 9xYzAB1234...
```

**Step 2: Send SOL**

Via Solana CLI:
```bash
solana transfer 9xYzAB1234... 2 --allow-unfunded-token-account
```

Or use devnet faucet:
```bash
solana airdrop 5 9xYzAB1234...
```

**Step 3: Verify Funding**

```bash
solana balance 9xYzAB1234...
# Should show >= 2 SOL
```

**Step 4: Create NFT**

Next mint request will automatically use on-chain minting instead of temporary IDs:

```bash
curl -X POST http://localhost:8080/api/nfts/mint \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Real On-Chain NFT",
    "owner": "HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG"
  }'
```

Response (Real Minting):
```json
{
  "success": true,
  "message": "✅ NFT minted on Solana!",
  "data": {
    "mintAddress": "5UP9sN7mXEbFG2oKwBJf3Z...",
    "isTemporary": false,
    "transactionHash": "3x2KpL..."
  }
}
```

## 🎯 User Flow

```
User connects wallet
      ↓
User goes to /mint
      ↓
Fills form (name, image, attributes)
      ↓
Frontend POST /api/nfts/mint
      ↓
Backend checks mint keypair balance
      ├─ Has SOL → Create on-chain NFT ✅
      └─ No SOL → Create temporary ID ⏳
      ↓
Prisma stores in PostgreSQL
      ↓
Response with mintAddress
      ↓
Frontend redirects to /nft/:mintAddress
      ↓
NFT visible on /explore
```

## 🔑 Environment Variables

```bash
# Server
PORT=8080                          # API port
NODE_ENV=development               # dev/production

# Database (PostgreSQL)
DATABASE_URL=postgresql://nftuser:nftpassword@localhost:5432/nft_marketplace

# Solana
SOLANA_NETWORK=devnet              # devnet/mainnet-beta
SOLANA_RPC_URL=http://127.0.0.1:8899  # RPC endpoint
```

## 🗄️ Database Management

### View Data with Prisma Studio

```bash
npm run prisma:studio
# Opens at http://localhost:5555
```

### Create New Migration

```bash
npm run prisma:migrate -- --name add_new_field
```

### Reset Database (⚠️ WARNING: Deletes all data)

```bash
npm run prisma:reset
```

### Access with pgAdmin

Navigate to: http://localhost:5050
- Email: admin@nft.local
- Password: admin
- Server: postgres
- Username: nftuser
- Password: nftpassword

## 📚 Additional Resources

- [Prisma Documentation](https://www.prisma.io/docs)
- [Express + TypeScript](https://expressjs.com/)
- [Solana Web3.js](https://solana-labs.github.io/solana-web3.js/)
- [Metaplex JS SDK](https://github.com/metaplex-foundation/js)
- [PostgreSQL Docs](https://www.postgresql.org/docs/)
- [Docker Compose](https://docs.docker.com/compose/)

## 🐛 Troubleshooting

### Database Connection Issues

**Error: ECONNREFUSED 127.0.0.1:5432**
```bash
# Ensure Docker containers are running
docker-compose ps

# Restart containers if needed
docker-compose down
docker-compose up -d

# Check logs
docker-compose logs postgres
```

**Error: User nftuser was denied access**
```bash
# Database permissions issue - restart containers fresh
docker-compose down -v  # -v removes volumes
docker-compose up -d
npm run prisma:migrate
```

**Error: relation "nft" does not exist**
```bash
# Migrations haven't been applied
npm run prisma:migrate

# Or check if you have wrong database name
echo $DATABASE_URL  # Should show nft_marketplace
```

### Prisma Issues

**Error: Prisma Client out of sync**
```bash
# Regenerate Prisma Client
npm run prisma:generate

# Or try
npm install @prisma/client
```

**Schema syntax error**
```bash
# Validate schema
npx prisma validate

# Format schema
npx prisma format
```

### Backend Connection Issues

**Error: Cannot find module '@prisma/client'**
```bash
# Install dependencies
npm install
npm run prisma:generate
```

**Port 8080 already in use**
```bash
# Change port in .env
PORT=3000

# Or kill process using port
lsof -i :8080
kill -9 <PID>
```

**Solana RPC connection failed**
- Check `.env` - SOLANA_RPC_URL should be `http://127.0.0.1:8899`
- If using public RPC: `https://api.devnet.solana.com`
- Verify local validator: `solana-test-validator --logs`

### Docker Issues

**Docker daemon not running**
- Open Docker Desktop app

**Permission denied while trying to connect to Docker daemon**
```bash
sudo usermod -aG docker $USER
# Logout and login again
```

**Container keeps crashing**
```bash
# View logs
docker-compose logs postgres

# Rebuild containers
docker-compose down
docker volume rm nft-marketplace_postgres_data
docker-compose up -d
```

## � Migration from SQLite to PostgreSQL + Prisma

### What Changed

**Before (SQLite with better-sqlite3):**
```typescript
import BetterSqlite3 from "better-sqlite3";
const db = new BetterSqlite3("marketplace.db");
const result = db.prepare("SELECT * FROM nft").all();
```
- ❌ No type safety
- ❌ No migrations
- ❌ Single-file database
- ❌ Not scalable for production

**After (PostgreSQL with Prisma):**
```typescript
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const result = await prisma.nFT.findMany(); // ✅ Fully typed!
```
- ✅ Full TypeScript type safety
- ✅ Automatic migrations
- ✅ Separate database server (Docker)
- ✅ Ready for production deployment

### Files Modified

1. **Removed:**
   - `better-sqlite3` dependency
   - Direct SQL queries from services

2. **Added:**
   - `@prisma/client` dependency
   - `prisma` dev dependency
   - `prisma/schema.prisma` file
   - `prisma/migrations/` directory
   - `docker-compose.yml` for PostgreSQL + pgAdmin
   - `postgres-init/01-init.sql` for database initialization

3. **Updated:**
   - `src/config/database.ts` - Now uses Prisma
   - `src/services/nft.service.ts` - Prisma queries instead of SQL
   - `src/controllers/` - TypeScript types from Prisma
   - `package.json` - Dependencies & npm scripts

### Why This Was Important

✅ **Type Safety** - Prisma generates types from schema
✅ **Scalability** - PostgreSQL for large datasets
✅ **Migrations** - Version control for database changes
✅ **Production Ready** - Industry-standard stack
✅ **Developer Experience** - Auto-completion, refactoring
✅ **Data Integrity** - ACID compliance, constraints

When deploying to production:

1. **Build**: `npm run build`
2. **Install dependencies**: `npm install --production`
3. **Set environment**: `NODE_ENV=production`
4. **Database**: 
   - Use managed PostgreSQL service (AWS RDS, Render, Railway, etc.)
   - Run migrations: `npm run prisma:migrate -- --skip-generate`
   - Backup regularly
5. **Solana keypair**: 
   - Transfer mainnet SOL (not devnet)
   - Secure keypair storage (environment variable or vault)
6. **Monitoring**: Add error logging, request tracking, and uptime monitoring

### Example Deployment (Railway, Render, etc.):

```bash
npm run build
npm start
```

### Environment Variables for Production:

```bash
DATABASE_URL=postgresql://produser:prodpassword@prod-db.example.com:5432/nft_marketplace
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_NETWORK=mainnet-beta
NODE_ENV=production
PORT=8080
```

### Database Backup:

```bash
# Create backup
pg_dump -U nftuser -h localhost nft_marketplace > backup.sql

# Restore backup
psql -U nftuser -h localhost nft_marketplace < backup.sql
```

