# NFT Marketplace Transaction Flow Implementation Guide

## Overview

This guide explains how to implement the buy/sell transaction flow on the frontend using the new transaction service endpoints.

---

## 1. List NFT for Sale

### Frontend Flow

```typescript
// Step 1: User clicks "List for Sale" button
const handleListNFT = async (nftMintAddress: string, price: number) => {
  if (!wallet.publicKey) {
    alert("Please connect wallet first");
    return;
  }

  try {
    setLoading(true);

    // Step 2: Call backend to create listing
    const response = await fetch("/api/transactions/list-nft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nftMintAddress,
        sellerAddress: wallet.publicKey.toString(),
        price, // in SOL
      }),
    });

    const data = await response.json();

    if (data.success) {
      alert(`NFT listed for ${price} SOL!`);
      // Refresh NFT page or redirect to portfolio
      router.refresh(); // Next.js refresh
    } else {
      alert(`Error: ${data.message}`);
    }
  } catch (error) {
    console.error("List error:", error);
    alert("Failed to list NFT");
  } finally {
    setLoading(false);
  }
};
```

### What Happens on Backend

1. Verify NFT exists in database
2. Verify seller owns the NFT
3. Check NFT isn't already listed
4. Create listing in database with:
   - `nftId` → NFT database ID
   - `seller` → Wallet address
   - `price` → SOL amount
   - `isActive` → true

---

## 2. Buy NFT (Complete Flow)

### Frontend Flow

```typescript
// Step 1: User clicks "Buy" button on NFT detail page
const handleBuyNFT = async (listingId: string) => {
  if (!wallet.publicKey || !signTransaction) {
    alert("Please connect wallet first");
    return;
  }

  try {
    setLoading(true);

    // Step 2: Request transaction from backend
    const response = await fetch("/api/transactions/create-buy-tx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId,
        buyerAddress: wallet.publicKey.toString(),
      }),
    });

    const data = await response.json();

    if (!data.success) {
      alert(`Error: ${data.message}`);
      return;
    }

    // Step 3: Deserialize transaction from backend
    const txBuffer = Buffer.from(data.data.transaction, "base64");
    const transaction = Transaction.from(txBuffer);

    // Step 4: User signs transaction
    const signedTx = await signTransaction(transaction);
    console.log("Transaction signed");

    // Step 5: Send signed transaction
    const connection = new Connection(
      "http://127.0.0.1:8899",
      "confirmed"
    );
    
    const signature = await connection.sendRawTransaction(
      signedTx.serialize()
    );
    console.log("Transaction sent:", signature);

    // Step 6: Wait for confirmation
    await connection.confirmTransaction(signature);
    console.log("Transaction confirmed:", signature);

    // Step 7: Notify backend that purchase is complete
    const confirmResponse = await fetch("/api/transactions/confirm-purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId,
        buyerAddress: wallet.publicKey.toString(),
        transactionHash: signature,
      }),
    });

    const confirmData = await confirmResponse.json();

    if (confirmData.success) {
      alert("NFT purchased successfully!");
      // Refresh page to update portfolio
      router.refresh();
    }
  } catch (error: any) {
    console.error("Buy error:", error);
    alert(`Transaction failed: ${error.message}`);
  } finally {
    setLoading(false);
  }
};
```

### What Happens on Backend

**Create Buy Transaction Endpoint** (`POST /api/transactions/create-buy-tx`):
1. Get listing details from database
2. Verify listing exists and is active
3. Build Solana transaction with two instructions:
   - **Instruction 1:** Transfer SOL from buyer to seller
   - **Instruction 2:** Transfer NFT from seller to buyer (1 token)
4. Set recent blockhash and fee payer
5. Serialize and return transaction as base64

**Confirm Purchase Endpoint** (`POST /api/transactions/confirm-purchase`):
1. Update listing as inactive
2. Update NFT owner in database to buyer
3. Create Transfer record (tracking ownership change)
4. Create Purchase record (tracking transaction)

---

## 3. Cancel Listing

### Frontend Flow

```typescript
const handleCancelListing = async (listingId: string) => {
  if (!wallet.publicKey) {
    alert("Please connect wallet first");
    return;
  }

  try {
    const response = await fetch("/api/transactions/cancel-listing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId,
        ownerAddress: wallet.publicKey.toString(),
      }),
    });

    const data = await response.json();

    if (data.success) {
      alert("Listing cancelled!");
      router.refresh();
    } else {
      alert(`Error: ${data.message}`);
    }
  } catch (error) {
    console.error("Cancel error:", error);
  }
};
```

---

## 4. Complete Code Example for NFT Detail Page

```typescript
// /app/nft/[mintAddress]/page.tsx
"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NFTDetail({ params }: { params: { mintAddress: string } }) {
  const [nft, setNft] = useState<any>(null);
  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const { connection } = useConnection();
  const wallet = useWallet();
  const router = useRouter();

  // ... existing fetch code ...

  const handleListNFT = async () => {
    const price = prompt("Enter price in SOL:");
    if (!price) return;

    try {
      setLoading(true);
      const response = await fetch("/api/transactions/list-nft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nftMintAddress: params.mintAddress,
          sellerAddress: wallet.publicKey!.toString(),
          price: parseFloat(price),
        }),
      });

      const data = await response.json();
      if (data.success) {
        alert("NFT listed for sale!");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBuyNFT = async () => {
    if (!wallet.publicKey || !wallet.signTransaction) {
      alert("Please connect wallet first");
      return;
    }

    try {
      setLoading(true);

      // Get serialized transaction from backend
      const response = await fetch("/api/transactions/create-buy-tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          buyerAddress: wallet.publicKey.toString(),
        }),
      });

      const data = await response.json();
      if (!data.success) throw new Error(data.message);

      // Rebuild transaction
      const txBuffer = Buffer.from(data.data.transaction, "base64");
      const transaction = Transaction.from(txBuffer);

      // User signs transaction
      const signedTx = await wallet.signTransaction(transaction);

      // Send to blockchain
      const signature = await connection.sendRawTransaction(
        signedTx.serialize()
      );

      // Wait for confirmation
      await connection.confirmTransaction(signature);

      // Notify backend
      const confirmResponse = await fetch("/api/transactions/confirm-purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          buyerAddress: wallet.publicKey.toString(),
          transactionHash: signature,
        }),
      });

      const confirmData = await confirmResponse.json();
      if (confirmData.success) {
        alert("Purchase successful!");
        router.refresh();
      }
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* NFT Content */}
      {nft && (
        <>
          <img
            src={nft.image}
            alt={nft.name}
            className="w-full rounded-lg mb-4"
          />
          <h1 className="text-3xl font-bold">{nft.name}</h1>
          <p className="text-gray-600">{nft.description}</p>
          <p className="text-sm">Owner: {nft.owner}</p>

          {/* List Button - Only if owner */}
          {wallet.publicKey?.toString() === nft.owner && !listing && (
            <button
              onClick={handleListNFT}
              disabled={loading}
              className="mt-4 px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Processing..." : "List for Sale"}
            </button>
          )}

          {/* Buy Button - Only if listed */}
          {listing && wallet.publicKey?.toString() !== nft.owner && (
            <button
              onClick={handleBuyNFT}
              disabled={loading}
              className="mt-4 px-6 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? "Processing..." : `Buy for ${listing.price} SOL`}
            </button>
          )}

          {/* Cancel Listing Button */}
          {listing && wallet.publicKey?.toString() === nft.owner && (
            <button
              onClick={async () => {
                try {
                  const response = await fetch(
                    "/api/transactions/cancel-listing",
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        listingId: listing.id,
                        ownerAddress: wallet.publicKey!.toString(),
                      }),
                    }
                  );
                  if ((await response.json()).success) {
                    router.refresh();
                  }
                } catch (error) {
                  console.error(error);
                }
              }}
              className="mt-2 px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Cancel Listing
            </button>
          )}
        </>
      )}
    </div>
  );
}
```

---

## 5. Important Notes

### Security Considerations
1. **Backend doesn't sign transactions** - User's wallet signs before sending
2. **Fee payer is buyer** - Buyer pays transaction fees
3. **Verify ownership on backend** - Always verify seller owns NFT
4. **Check listing status** - Ensure listing is still active before confirming

### Error Handling
- User cancels signing → Transaction returns to pending state
- Network error → User can retry
- NFT already delisted → Error when confirming purchase
- Insufficient SOL → Transaction fails with clear error

### Testing
```bash
# Test with curl
curl -X POST http://localhost:8080/api/transactions/list-nft \
  -H "Content-Type: application/json" \
  -d '{
    "nftMintAddress": "CyLa9qw7jqm2rkPpBirycfBXTDXWRFHV7Dg4NSRfwrbh",
    "sellerAddress": "7Zj8uiJenuhqWvxtSa8J69yv49UiBcmD1wxnBcmRGy8J",
    "price": 0.5
  }'
```

---

## 6. What's Missing (Future Enhancements)

1. **Approval flow** - Some contracts require explicit approval
2. **Associated Token Account creation** - Auto-create if buyer doesn't have one
3. **Commission/fees** - Take marketplace fee from sale
4. **Auction system** - Add time-based auctions
5. **Raydium integration** - Price discovery from AMM

---

**Last Updated:** February 27, 2026
**Status:** Ready for frontend implementation
