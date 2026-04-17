# Transaction Verification & Testing Guide

## Overview

This guide covers testing marketplace transactions on a **local Solana validator** using real-time verification and balance checking.

## Quick Start: Run Tests Locally

### Step 1: Start Local Solana Validator

```bash
# In Terminal 1
solana-test-validator --reset
```

This starts a local Solana blockchain at `http://127.0.0.1:8899`

### Step 2: Run the Backend

```bash
# In Terminal 2
cd backend
npm run dev
```

### Step 3: Run Transaction Tests

```bash
# In Terminal 3
cd backend
npx ts-node src/utils/tx-verification.test.ts
```

Expected output:
```
🚀 Starting TX Verification Tests...

📝 Test 1: Simple SOL Transfer
================================
Sender: 8YLnD...
Receiver: CmB5N...

💸 Airdropping SOL to sender...
✅ Airdrop confirmed

📤 Creating transfer transaction...
Transaction sent: 5z8Kw...

⏳ Waiting for confirmation...
✅ Transaction confirmed at slot: 42

🔍 Verifying transaction...
✅ Transaction verified on-chain

💰 Verifying balances...
✅ Balance verification valid: true

✅ Test 1 passed!
```

---

## Available Utilities

### 1. **verifyTransaction()**

Verify a transaction exists on-chain and succeeded.

```typescript
import { verifyTransaction } from "./utils/tx-verification";

const result = await verifyTransaction(
  connection,
  "5z8KwXs2xL...",           // transaction hash
  "buyer_address",            // from address
  "seller_address",           // to address
  1_000_000_000              // expected amount (1 SOL in lamports)
);

console.log(result.valid); // true/false
```

### 2. **verifyTransactionSimple()**

Quick check that a transaction exists and didn't fail.

```typescript
const isValid = await verifyTransactionSimple(
  connection,
  transactionHash
);
```

### 3. **verifyBalances()**

Verify that account balances changed as expected after a purchase.

```typescript
const balanceResult = await verifyBalances(
  connection,
  buyer.publicKey.toString(),
  seller.publicKey.toString(),
  0.5 * LAMPORTS_PER_SOL      // 0.5 SOL
);

if (balanceResult.isValid) {
  console.log(`✅ Seller received ${balanceResult.actualTransfer} lamports`);
}
```

**Returns:**
```typescript
{
  fromBalanceBefore: 2000000000,
  fromBalanceAfter: 1500000000,
  toBalanceBefore: 500000000,
  toBalanceAfter: 1000000000,
  expectedTransfer: 500000000,
  actualTransfer: 500000000,
  isValid: true
}
```

### 4. **waitForTransactionConfirmation()**

Wait for a transaction to be confirmed on-chain (with timeout).

```typescript
const result = await waitForTransactionConfirmation(
  connection,
  transactionSignature,
  30000  // timeout in ms
);

if (result.confirmed) {
  console.log(`✅ Confirmed at slot ${result.slot}`);
} else {
  console.log(`❌ Confirmation timeout`);
}
```

### 5. **subscribeToTransactionLogs()**

Listen for real-time program logs/events (useful for marketplace UI).

```typescript
const subscriptionId = await subscribeToTransactionLogs(
  connection,
  address,  // program/marketplace address
  (logs) => {
    console.log(`📋 New transaction: ${logs.signature}`);
    console.log(`   Logs:`, logs.logs);
  }
);

// Later, unsubscribe:
await unsubscribeFromLogs(connection, subscriptionId);
```

---

## Integration with Transaction Service

Update `transaction.service.ts` to use enhanced verification:

```typescript
import {
  verifyTransaction,
  verifyBalances,
  waitForTransactionConfirmation,
} from "../utils/tx-verification";

export class TransactionService {
  public async completePurchase(
    listingId: string,
    buyer: string,
    transactionHash: string,
  ) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { nft: true },
    });

    // ✅ Step 1: Verify transaction exists on-chain
    console.log(`🔐 Verifying transaction: ${transactionHash}`);
    const transferInfo = await verifyTransaction(
      getConnection(),
      transactionHash,
      buyer,
      listing.seller,
      Math.floor(listing.price * LAMPORTS_PER_SOL)
    );

    if (!transferInfo.valid) {
      throw new Error("Transaction verification failed");
    }

    // ✅ Step 2: Verify balances changed
    const balances = await verifyBalances(
      getConnection(),
      buyer,
      listing.seller,
      Math.floor(listing.price * LAMPORTS_PER_SOL)
    );

    if (!balances.isValid) {
      throw new Error("Balance verification failed");
    }

    // ✅ Step 3: Record the purchase
    const purchase = await this.prisma.purchase.create({
      data: {
        listingId,
        buyer,
        price: listing.price,
        transactionHash,
      },
    });

    return purchase;
  }
}
```

---

## Testing Scenarios

### Scenario 1: Successful Purchase

```bash
# Test workflow:
1. Create listing (Seller lists NFT at 0.5 SOL)
2. Buyer creates transaction (signs in wallet)
3. Frontend broadcasts transaction
4. completePurchase() endpoint called with TX hash

# What gets verified:
✅ Transaction exists on-chain
✅ Transaction succeeded (no errors)
✅ Buyer's balance decreased
✅ Seller's balance increased
✅ NFT ownership transferred

# Result: Purchase recorded, NFT transferred
```

### Scenario 2: Failed Transaction

```bash
# If transaction failed on-chain:
❌ verifyTransaction() throws error
   → completePurchase() fails
   → Purchase NOT recorded
   → NFT stays with original owner
   → Buyer's SOL returned (transaction failed anyway)
```

### Scenario 3: Insufficient Funds

```bash
# If buyer doesn't have enough SOL:
❌ Transaction fails on Solana
❌ verifyTransaction() detects failure
❌ completePurchase() throws error
❌ Frontend shows error to user
```

---

## Real-time Marketplace Monitoring

### Monitor Marketplace Activity

```typescript
// Listen for all transactions from a marketplace program
const subscriptionId = await subscribeToTransactionLogs(
  connection,
  marketplaceProgramAddress,
  (logs) => {
    // Broadcast to frontend via WebSocket/Server-Sent Events
    io.emit("marketplace-activity", {
      signature: logs.signature,
      timestamp: new Date(),
      action: logs.logs.includes("purchase") ? "purchase" : "listing",
    });
  }
);
```

### Frontend Real-time Updates

```typescript
// In Next.js component
useEffect(() => {
  socket.on("marketplace-activity", (event) => {
    console.log(`🎉 Someone ${event.action}d an NFT!`);
    // Refresh listings/portfolio
    refetchListings();
  });

  return () => socket.off("marketplace-activity");
}, []);
```

---

## Common Issues & Solutions

### Issue 1: "Transaction not found"

```
❌ Error: Transaction not found on-chain

Causes:
1. Network delay (transaction hasn't propagated yet)
2. Wrong RPC endpoint
3. Transaction was never broadcast

Solution:
- Use waitForTransactionConfirmation() with higher timeout
- Check RPC URL is correct
- Verify transaction was actually sent from wallet
```

### Issue 2: "Balance verification failed"

```
❌ Balance verification failed: Invalid transfer amount

Causes:
1. Transaction included fees (reduces transfer amount)
2. Multiple transactions from same account
3. Wrong expected amount

Solution:
- Allow for ~5000 lamports fee tolerance
- Query fresh balance after short delay
- Verify buyer sent correct amount
```

### Issue 3: Local validator issues

```
❌ Connection refused at http://127.0.0.1:8899

Solution:
# Restart validator
solana-test-validator --reset

# Or check if it's running:
ps aux | grep solana-test-validator
```

---

## Performance Considerations

### Transaction Verification Timing

| Operation | Time |
|-----------|------|
| Send transaction | ~1s |
| First confirmation | ~400ms-1s |
| Balance check | ~200ms |
| Full verification | ~1-2s |

### Optimization Tips

```typescript
// ❌ Don't: Query sequentially
await verifyTransaction(...);      // ~1s
await verifyBalances(...);         // ~0.2s
await waitForConfirmation(...);    // ~0.5s
// Total: ~1.7s

// ✅ Do: Query in parallel (where possible)
const [tx, balances] = await Promise.all([
  verifyTransaction(...),
  verifyBalances(...),
]);
// Total: ~1s
```

---

## Production Deployment

### On Mainnet/Devnet:

```typescript
const connection = new Connection(
  "https://api.mainnet-beta.solana.com",
  "confirmed"
);

// Same APIs work on mainnet!
const result = await verifyTransaction(
  connection,
  transactionHash,
  ...
);
```

### Increased Robustness for Production:

```typescript
// 1. Add retry logic
async function verifyWithRetry(txHash: string, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await verifyTransactionSimple(connection, txHash);
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

// 2. Add timeout
const timeoutPromise = new Promise((_, reject) =>
  setTimeout(() => reject(new Error("Timeout")), 30000)
);
await Promise.race([
  verifyTransaction(...),
  timeoutPromise,
]);

// 3. Log all verification attempts
console.log({
  timestamp: new Date().toISOString(),
  txHash,
  verified: result.valid,
  buyer,
  seller,
  amount,
});
```

---

## Next Steps

1. ✅ Test with local validator (completed)
2. ⏳ Integrate into `completePurchase()` endpoint
3. ⏳ Add WebSocket events for real-time UI updates
4. ⏳ Deploy to devnet and test with Phantom wallet
5. ⏳ Monitor metrics and optimize performance

---

## Reference

**Files:**
- `src/utils/tx-verification.ts` - Core utilities
- `src/utils/tx-verification.test.ts` - Test examples
- `src/services/transaction.service.ts` - Integration point

**Documentation:**
- [Solana Transaction Structure](https://docs.solana.com/developing/programming-model/transactions)
- [Connection API](https://docs.solana.com/api/http)
- [Web3.js Docs](https://docs.solana.com/es/developers/clients/javascript-reference)
