# NFT Marketplace - Testing Guide

## Prerequisites

Make sure all services are running:
```bash
./start-all.sh
# or manually:
# Terminal 1: docker compose up -d
# Terminal 2: solana-test-validator
# Terminal 3: cd backend && npm run dev
# Terminal 4: cd frontend && npm run dev
```

**Check endpoints respond:**
```bash
curl -s http://localhost:8080/health | jq .
curl -s http://localhost:3000 2>&1 | head -1
curl -s http://localhost:8080/api/nfts | jq '.data.nfts | length'
```

All should return data without errors.

---

## Test 1: Frontend Loads ✅

**Expected:** http://localhost:3000 shows NFT Marketplace

```
1. Open browser → http://localhost:3000
2. Should see:
   - ✅ Header with "NFT Marketplace"
   - ✅ "Explore" link in nav
   - ✅ "Connect Wallet" button (top right)
   - ✅ Featured NFTs displayed (2 cards)
   - ✅ "Explore NFTs" button
3. No console errors (F12 → Console)
```

**If fails:**
- Check backend: `curl http://localhost:8080/health`
- Check database: `curl http://localhost:8080/api/nfts | jq '.data.nfts | length'`
- Restart services: `docker compose restart`

---

## Test 2: Connect Wallet 🔌

**Expected:** Phantom wallet connects and shows address

```
1. Click "Connect Wallet" button (top right)
2. Phantom extension popup appears
3. Click "Connect" in Phantom
4. Button shows your wallet address (e.g., "HSak...4LZG")
5. "Disconnect" option appears in dropdown
```

**If fails:**
- Phantom not installed? Install from: https://phantom.app
- Phantom on wrong network? Switch to Solana (Devnet)
- Refresh page and try again

---

## Test 3: Explore Page - See All NFTs 📊

**Expected:** See all 9 NFTs in database

```
1. Click "Explore" in header
2. Page loads with grid of NFTs
3. Count cards:
   - [ ] Should see 9+ NFTs
   - [ ] Each card shows image, name, mint address
   - [ ] Some have "For Sale" badge (if listed)
   - [ ] Some have price (if listed)
4. Pagination works:
   - [ ] "Previous/Next" buttons visible
   - [ ] Current page shows (e.g., "Page 1 of 1")
```

**If no NFTs show:**
```bash
# Check database has data
curl -s http://localhost:8080/api/nfts | jq '.data.nfts | length'
# Should return: 9 (or your count)

# Check listings endpoint
curl -s http://localhost:8080/api/listings | jq '.data.listings | length'
```

---

## Test 4: NFT Detail Page 🔍

**Expected:** Click NFT → See details and buy/sell options

```
1. On Explore page, click any NFT card
2. Redirected to detail page (/nft/[mintAddress])
3. See display:
   - [ ] NFT image
   - [ ] NFT name
   - [ ] Mint address (Solana token address)
   - [ ] Description (if available)
   - [ ] Owner address
   - [ ] Attributes/traits (if any)
4. Buttons appear:
   - [ ] If you DON'T own it:
       "Buy Now" button (if listed for sale)
   - [ ] If YOU own it:
       "List for Sale" button
       "Cancel Listing" button (if already listed)
5. Back link to Explore
```

**If buttons missing:**
- Not connected wallet? Click "Connect Wallet" first
- You're the owner? Check owner address matches your wallet

---

## Test 5: List NFT for Sale 💰

**Expected:** Set price and list your NFT

```
Prerequisite: You must own an NFT
- If you don't own any, mint one first (Test 6)

Steps:
1. Go to an NFT detail page that you own
2. Click "List for Sale" button
3. Modal appears with:
   - [ ] Price input field
   - [ ] "List" button
   - [ ] Cancel option
4. Enter price (e.g., "2.5" SOL)
5. Click "List" button
6. Approve transaction in Phantom:
   - [ ] Phantom popup shows transaction details
   - [ ] Review and click "Approve"
7. Wait for confirmation:
   - [ ] "Listing in progress..." message
   - [ ] Confirmation message
   - [ ] Page refreshes or updates
8. Verify listing worked:
   - [ ] "For Sale" badge appears on card
   - [ ] Price shows on card
   - [ ] Button changes to "Cancel Listing"
   - [ ] Price displays on detail page
```

**If listing fails:**
```
- Check browser console for error message
- Verify you own the NFT
- Check POL balance: solana balance [your-address] --url http://127.0.0.1:8899
- Should have >1 SOL
```

---

## Test 6: Buy NFT with Quick Modal 🛒

**Expected:** Click Buy → Modal → Sign → Purchase complete

```
Prerequisite:
- Find an NFT that's "For Sale"
- Ideally buy the one you just listed (to test with same wallet)

Steps:
1. Go to Explore page
2. Find a "For Sale" NFT (has price badge)
3. Click "Buy Now" button on card
4. Modal opens showing:
   - [ ] NFT name
   - [ ] Price in SOL
   - [ ] "Buy" button
   - [ ] Close (X) button
5. Click "Buy" button
6. Phantom popup appears:
   - [ ] Transaction summary shows
   - [ ] SOL transfer amount shows
   - [ ] NFT mint address shows
7. Click "Approve" in Phantom
8. Wait for transaction:
   - [ ] Loading spinner appears
   - [ ] "Processing..." message
   - [ ] May take 5-10 seconds
9. Success! Modal shows:
   - [ ] ✅ Purchase successful message
   - [ ] You can close modal
10. Verify purchase:
    - [ ] Modal closes automatically or on click
    - [ ] Card no longer shows "For Sale" (now owned by you)
    - [ ] Explore page refreshes
    - [ ] You can now see it in Portfolio
```

**If purchase fails:**
```
Error: "Not enough SOL"?
- Check balance: solana balance [your-address] --url http://127.0.0.1:8899
- Mint another NFT gets free 2 SOL

Error: "Insufficient balance"?
- Same as above

Error: "Transaction failed"?
- Network issue, try again
- Check validator is running
```

---

## Test 7: Buy NFT from Detail Page 📄

**Expected:** Click Buy on detail page → See full transaction flow

```
Prerequisite:
- Find another "For Sale" NFT you don't own
- From Explore, click the NFT to go to detail page

Steps:
1. On detail page, see "Buy Now" button
2. Click "Buy Now"
3. Modal opens (same as Test 6)
4. Complete purchase same as Test 6
5. After success:
   - [ ] Modal closes
   - [ ] Page shows updated info
   - [ ] You are now the owner
   - [ ] Buttons change to "List for Sale" / "Cancel Listing"
```

---

## Test 8: View Portfolio 👤

**Expected:** See your owned NFTs in Portfolio

```
Steps:
1. Make sure wallet is connected
2. Click "Portfolio" in header (should appear when connected)
3. Portfolio page loads
4. See:
   - [ ] Card showing "Total NFTs: X"
   - [ ] Card showing "Listed for Sale: Y"
   - [ ] Grid of NFT cards you own
   - [ ] For each card:
       - [x] Your wallet is the owner
       - [x] Shows price if listed
       - [x] Shows "For Sale" badge if listed
5. Count NFTs:
   - [ ] Should include ones you bought
   - [ ] Should include ones you listed
   - [ ] Should NOT include ones you sold
```

**If portfolio is empty:**
- Did you actually buy/own any NFTs?
- Are you connected with the right wallet?
- Check database: `curl http://localhost:8080/api/portfolio/[your-address]`

---

## Test 9: Full End-to-End Workflow 🔄

**Complete test: Mint → List → Buy → Verify**

```
1. ✅ Mint a new NFT:
   - Go to /mint page
   - Fill form (name, description, image)
   - Add an attribute
   - Click "Mint NFT"
   - Wait for confirmation
   - See mint address appears
   
2. ✅ List it for sale:
   - Go to that NFT detail page
   - Click "List for Sale"
   - Set price (e.g., 1.5 SOL)
   - Confirm and sign
   - See "For Sale" badge
   
3. ✅ Switch wallet (simulate different user):
   - Option A: Use different Phantom account
   - Option B: Use testnet faucet to fund another address
   - Option C: Create second browser profile with different wallet
   
4. ✅ Buy with new wallet:
   - Find your listed NFT on Explore
   - Click "Buy Now"
   - Sign with new wallet
   - Wait for confirmation
   
5. ✅ Verify ownership transferred:
   - Check original wallet portfolio:
     - NFT should NO LONGER appear (you sold it)
   - Check new wallet portfolio:
     - NFT should appear as owned
```

**If this all works:** ✅ **PROJECT IS READY TO SHIP!**

---

## Test 10: Error Scenarios 🚨

**Test error handling:**

```
1. Try to buy with insufficient SOL:
   - [ ] Error message appears
   - [ ] Transaction doesn't complete
   - [ ] Can retry

2. Try to buy your own NFT:
   - [ ] Should still work (for testing)
   - [ ] Or show appropriate error

3. Try to list already-listed NFT:
   - [ ] Should prevent double listing
   - [ ] Show "Already Listed" message

4. Disconnect wallet and try to buy:
   - [ ] Should prompt "Connect wallet"
   - [ ] No transaction sent

5. Network disconnects during transaction:
   - [ ] Shows error
   - [ ] Can retry
```

---

## Verification Checklist ✅

Use this to verify everything works:

### Frontend & Navigation
- [ ] Home page loads without errors
- [ ] Explore page shows 9+ NFTs
- [ ] NFT detail page displays correctly
- [ ] Portfolio page works when connected
- [ ] No console errors anywhere (F12)

### Wallet Integration  
- [ ] Connect Wallet button works
- [ ] Phantom popup appears
- [ ] Wallet address displays after connection
- [ ] Disconnect works

### Marketplace Features
- [ ] Can list NFT for sale
- [ ] Listing shows on Explore page
- [ ] Can buy NFT with modal
- [ ] Portfolio updates after purchase
- [ ] Ownership transfers correctly

### Edge Cases
- [ ] Error messages display properly
- [ ] Can't buy without connected wallet
- [ ] Can't list someone else's NFT
- [ ] Transaction failures handled gracefully

---

## Quick Debug Commands

If something breaks:

```bash
# Check all services running
docker ps | grep nft-marketplace
lsof -i :3000 :8080 :8899

# Check database
curl -s http://localhost:8080/api/nfts | jq '.data.nfts | length'
curl -s http://localhost:8080/api/listings | jq '.data.listings | length'

# Check Solana
solana balance -um --url http://127.0.0.1:8899

# Restart everything
docker compose down
docker compose up -d
sleep 2
# Then restart backend and frontend terminals
```

---

## After All Tests Pass ✅

Once everything works:
1. Document any issues found
2. Create README.md with setup instructions
3. Create API.md with endpoint documentation
4. Commit changes: `git add -A && git commit -m "NFT Marketplace: All features working"`
5. Ready for final review!

---

**Status:** Ready for testing on Feb 28, 2026
