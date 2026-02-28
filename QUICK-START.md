# Quick Start - NFT Marketplace

## 🚀 One Command Startup (Auto-launches all services)

```bash
cd /Users/laylaabdulla/nft-marketplace
./start-all.sh
```

This will:
✅ Start Docker PostgreSQL  
✅ Open Terminal with Solana Validator  
✅ Open Terminal with Backend  
✅ Open Terminal with Frontend  

Then open: **http://localhost:3000**

---

## 📋 Manual Startup (4 Separate Terminals)

If the auto script doesn't work, do this manually:

### Terminal 1: PostgreSQL
```bash
cd /Users/laylaabdulla/nft-marketplace
docker compose up -d
```

### Terminal 2: Solana Validator
```bash
cd /Users/laylaabdulla/nft-marketplace
solana-test-validator
```

### Terminal 3: Backend
```bash
cd /Users/laylaabdulla/nft-marketplace/backend
npm run dev
```

### Terminal 4: Frontend
```bash
cd /Users/laylaabdulla/nft-marketplace/frontend
npm run dev
```

Then: **http://localhost:3000**

---

## ❌ Shutdown

When done, **close terminals and run:**
```bash
cd /Users/laylaabdulla/nft-marketplace
docker compose down
```

---

## 🤔 Architecture: Solana vs Ethereum

### Your NFT Storage Model

```
┌──────────────┐                        ┌─────────────┐
│  Solana      │ ◄────────────────────► │ PostgreSQL  │
│  Blockchain  │  Mint Address & Txs    │ Database    │
│              │                        │             │
│ ✅ Token     │                        │ ✅ Metadata │
│ ✅ Ownership │                        │ ✅ Listing  │
│ ✅ Transfers │                        │ ✅ History  │
└──────────────┘                        └─────────────┘
  (On-chain)                              (Off-chain)
```

**What's Where:**

| Item | Location | Reason |
|------|----------|--------|
| Mint address (SPL token ID) | Solana | Proof of ownership |
| NFT metadata (name, image, attributes) | PostgreSQL | Searchable & fast |
| Ownership transfers | Both | Both required |
| Listing status & price | PostgreSQL | Quick queries |

**Why Split?**
- Solana = immutable, decentralized, expensive per write
- Database = flexible, searchable, cheap, centralized

This is the best of both worlds! 🎯

---

## 🧪 Test Checklist

After starting services:

- [ ] http://localhost:3000 loads without errors
- [ ] Explore page shows NFTs
- [ ] Connect Phantom wallet
- [ ] Go to Mint page and create an NFT
- [ ] See it appear on Explore page with real mint address
- [ ] List it for sale
- [ ] Click "Buy Now" and sign transaction
- [ ] Check Portfolio - you own it now

---

## 📚 Full Guides

- **Detailed startup**: See `STARTUP-GUIDE.md`
- **Troubleshooting**: See `STARTUP-GUIDE.md` - Troubleshooting section
- **Transaction flow**: See `TRANSACTION-FLOW.md`

---

Generated: February 28, 2026
