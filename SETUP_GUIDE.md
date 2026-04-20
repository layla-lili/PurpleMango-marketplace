# 🚀 NFT Marketplace Setup Guide

Complete guide for setting up accounts, funding wallets, and understanding the marketplace.

---

## Part 1: Creating Solana Accounts

You need **2 test accounts** to test the marketplace (seller and buyer).

### Option A: Using Phantom Wallet (Easiest ✅ Recommended)

**Step 1: Install Phantom**
- Go to https://phantom.app
- Install extension for your browser (Chrome, Firefox, Safari, Edge)
- Open Phantom after installation

**Step 2: Create First Account (Seller)**
1. Click **"Create new wallet"**
2. Set a strong password (you'll need this to unlock wallet)
3. Save your **Secret Recovery Phrase** (12 words) in a safe place
   - ⚠️ **DO NOT SHARE** this phrase with anyone
   - Anyone with these words can access your funds
4. Confirm the words in order
5. Click "Create" - Account created! ✅

**Step 3: Create Second Account (Buyer)**
1. Click your account name at top of Phantom
2. Click **"Add/Connect Wallet"**
3. Select **"Create a new wallet"**
4. Repeat steps 2-4 above with a different password
5. Now you have 2 accounts to switch between!

**Finding Your Address:**
1. Click on account name
2. Your address appears (looks like: `2J4mPyQXNj8mLZp3V4qR...`)
3. Click copy icon - it's in your clipboard!

**To Switch Between Accounts:**
- Click account selector (top of Phantom) → Select different account
- Your balance and NFTs will change

---

### Option B: Using `solana-keygen` (Command Line)

**If you prefer terminal-based setup:**

**Step 1: Install Solana CLI**
```bash
# macOS/Linux
sh -c "$(curl -sSfL https://release.solana.com/v1.17.0/install)"

# Verify installation
solana --version
```

**Step 2: Create Wallet 1 (Seller)**
```bash
# Create a new keypair
solana-keygen new --outfile ~/seller-wallet.json

# Set your wallet
solana config set --keypair ~/seller-wallet.json

# Get address
solana address
```

**Step 3: Create Wallet 2 (Buyer)**
```bash
# Create another keypair
solana-keygen new --outfile ~/buyer-wallet.json

# To switch wallets later:
solana config set --keypair ~/buyer-wallet.json
solana address
```

**To Find Your Address:**
```bash
# Current wallet's address
solana address

# Or directly from keypair
solana-keygen pubkey ~/seller-wallet.json
```

---

## Part 2: Funding Your Localnet Accounts

Localnet gives you **unlimited test SOL**. You need to airdrop SOL to your accounts.

### Airdrop SOL (Free Test Funds)

**Using Phantom:**
1. Make sure you're on **Localnet** network
2. Open Phantom → Settings → Change Network → **Localnet**
3. On Explore page, you'll see airdrop option (if localnet is running)

**Using CLI:**
```bash
# Airdrop 10 SOL to seller
solana airdrop 10 --url http://localhost:8899

# Airdrop 10 SOL to buyer (switch wallet first)
solana config set --keypair ~/buyer-wallet.json
solana airdrop 10 --url http://localhost:8899

# Check balance
solana balance --url http://localhost:8899
```

**Check Balance in Phantom:**
1. Open Phantom
2. Look at the balance displayed next to SOL icon
3. It should show ~10 SOL (or whatever you airdropped)

**If Balance Shows 0 in Phantom:**
- ✅ **Frontend Fix**: Restart frontend - we fixed it to connect to localnet
- ✅ **Network Check**: Make sure Phantom is on "Localnet" (Custom RPC: http://localhost:8899)
- ✅ **Airdrop**: Verify you airdropped SOL with the CLI

---

## Part 3: Understanding Accounts in Marketplace

### What is a Solana Address?

```
2J4mPyQXNj8mLZp3V4qR7sT9uV1wX3yZ5aBcDeFgHiJ
 └─────────────────────────────────────────────┘
          Your Unique Wallet Address
          (Like a bank account number)
```

**Characteristics:**
- ✅ 44 characters long
- ✅ Unique to you
- ✅ Public - you can share it (it's like your email)
- ✅ Never changes for that keypair

### Where to Find Your Address

**In Phantom Wallet:**
1. Click the **Account** button/name at top
2. Your address shown in dropdown
3. Click to copy to clipboard
4. Paste anywhere you need it

**In Terminal:**
```bash
solana address

# Or get from file
solana-keygen pubkey ~/seller-wallet.json
```

### Testing the Marketplace

**Seller Flow:**
1. Use **Seller Wallet** (Account 1)
2. Go to http://localhost:3000/mint
3. Mint a new NFT
4. Go to /portfolio → Click "List for Sale"
5. Set price (e.g., 5 SOL)
6. Sign transaction in Phantom

**Buyer Flow (After Listing):**
1. **Switch to Buyer Wallet** in Phantom
2. Go to http://localhost:3000/explore
3. Find the seller's NFT listing
4. Click "Buy Now"
5. Confirm price and click "Confirm Purchase"
6. Sign transaction in Phantom
7. ✅ NFT transferred to buyer!

---

## Part 4: Understanding NFT Attributes

NFT attributes are metadata tags that enable filtering and discovery. They describe properties of your NFT.

### Attributes Structure (For Tea Art Theme)

All NFTs in the marketplace share these standard attributes:

```typescript
attributes: {
  // Core identification
  category: "tea_art",           // Main theme: tea_art, gaming, art, merch
  
  // Tea-specific attributes
  type: "black_tea",             // black_tea, green_tea, herbal, oolong
  flavor: "bergamot",            // bergamot, mint, chamomile, matcha, etc
  temperature: "hot",            // hot, cold, iced
  origin: "britain",             // britain, india, japan, china, etc
  rarity: "common"               // common, rare, epic, legendary
}
```

### Example Attributes by Category

**Tea Art:**
```json
{
  "category": "tea_art",
  "type": "black_tea",
  "flavor": "bergamot",
  "temperature": "hot",
  "origin": "britain",
  "rarity": "common"
}
```

**Gaming Asset (for future):**
```json
{
  "category": "gaming",
  "game": "RPG_Fantasy",
  "item_type": "sword",
  "rarity": "legendary",
  "level": "50",
  "power": "1000"
}
```

**Art (for future):**
```json
{
  "category": "art",
  "art_style": "abstract",
  "artist": "name",
  "medium": "digital",
  "year": "2026",
  "rarity": "unique"
}
```

### Standard Rarity Tiers

- **Common** - Easy to find, lower value
- **Rare** - Less common, higher value
- **Epic** - Very rare, significant value
- **Legendary** - Extremely rare, highest value

---

## Part 5: Do NFTs Need Images?

### Short Answer: ❌ No, images are optional

**Technical Reality:**
- Solana NFTs are just tokens (fungible/non-fungible)
- Image is stored in **metadata**, not on-chain
- You can have an NFT with no image
- Metadata points to external image URL

### Long Answer: ✅ Yes, you should include images

**Why Images Matter:**
- **Better UX** - Users see what they're buying
- **Visual Appeal** - Marketplace looks professional
- **Higher Value** - NFTs with images perceived as more legitimate
- **Collectible** - People want to display their NFTs

### Image Best Practices

**Size & Format:**
- ✅ **Size**: 400x400 pixels (square is standard)
- ✅ **Format**: JPG or PNG
- ✅ **File Size**: < 2MB (for fast loading)

**Where to Host Images:**
1. **Unsplash** (Free stock photos)
   - https://unsplash.com
   - Use direct image URL in NFT metadata
   
2. **Arweave** (Decentralized storage)
   - Permanent storage on blockchain
   - Better for production
   
3. **IPFS** (InterPlanetary File System)
   - Decentralized, pinned storage
   - Recommended for production
   
4. **Simple HTTP URL** (For testing)
   - Works fine for development
   - May break if host goes down

### Image URL in NFT Metadata

```typescript
// When creating NFT:
const nftMetadata = {
  name: "Earl Grey Premium",
  description: "Sophisticated tea NFT",
  image: "https://images.unsplash.com/photo-1552820728-8ac41f1b4601?w=400",
  // ☝️ This URL displays the image in marketplace
}
```

---

## Part 6: Testing Checklist

Use this to verify everything works:

```
Account Setup
- [ ] Created Seller wallet (Phantom or keygen)
- [ ] Created Buyer wallet
- [ ] Can find both addresses

Funding
- [ ] Airdropped 10 SOL to seller
- [ ] Airdropped 10 SOL to buyer
- [ ] Balance shows correctly in Phantom
- [ ] Balance shows in marketplace header (after frontend restart)

Minting
- [ ] Connected as seller wallet
- [ ] Went to /mint page
- [ ] Created new NFT
- [ ] Got transaction signature
- [ ] NFT appears in /portfolio

Listing
- [ ] In portfolio, listed NFT for sale (5 SOL)
- [ ] Listing appears in /explore page
- [ ] Price shows correctly

Buying
- [ ] Switched to buyer wallet
- [ ] Went to /explore
- [ ] Clicked "Buy Now" on seller's NFT
- [ ] Confirmed purchase
- [ ] Transaction signed in Phantom
- [ ] Got success message
- [ ] NFT now in buyer's portfolio
- [ ] SOL transferred to seller
- [ ] Listing shows as sold

Attributes & Filtering (Future)
- [ ] NFT has proper attributes in database
- [ ] Attributes include: category, type, flavor, temperature, origin, rarity
- [ ] Ready for future filter implementation
```

---

## Troubleshooting

### Balance Shows 0 in Marketplace

**Fix:**
1. Restart frontend: `npm run dev` (in frontend folder)
2. Make sure Phantom is set to **Localnet**
3. Verify CLI shows balance: `solana balance --url http://localhost:8899`

### Can't Find My Address

**Terminal:**
```bash
# Get address from keyfile
solana-keygen pubkey ~/seller-wallet.json
```

**Phantom:**
- Top right → Account name → Your address in dropdown

### Airdrop Not Working

```bash
# Make sure localnet is running
solana config set --url http://localhost:8899
solana status

# Try airdrop again
solana airdrop 10

# Check balance
solana balance
```

### Transaction Failed

1. **Restart localnet**: `solana-test-validator`
2. **Check balance**: Do you have enough SOL?
3. **Check logs**: Look for error messages
4. **Try again**: Network may have temporary hiccup

---

**Last Updated:** April 20, 2026  
**Status:** ✅ Production Ready for Localnet Testing
