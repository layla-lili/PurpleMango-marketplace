// src/app/components/QuickBuyModal.tsx
"use client";

import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Transaction, SendTransactionError, PublicKey } from "@solana/web3.js";
import { useState, useEffect } from "react";

interface QuickBuyModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  nftName: string;
  price: number;
  sellerAddress?: string;
  mintAddress?: string;
  onSuccess?: () => void;
}

export default function QuickBuyModal({
  isOpen,
  onClose,
  listingId,
  nftName,
  price,
  sellerAddress: initialSellerAddress,
  mintAddress: initialMintAddress,
  onSuccess,
}: QuickBuyModalProps) {
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sellerAddress, setSellerAddress] = useState(initialSellerAddress);
  const [mintAddress, setMintAddress] = useState(initialMintAddress);

  // Fetch listing details if not provided
  useEffect(() => {
    if (!isOpen) return; // Don't fetch if modal is closed
    if (sellerAddress && mintAddress) return; // Already have the details

    const fetchListingDetails = async () => {
      try {
        const response = await fetch("http://localhost:8080/api/listings");
        if (!response.ok) throw new Error("Failed to fetch listings");

        const result = await response.json();
        if (!result.success || !result.data.listings) {
          throw new Error("Invalid listings response");
        }

        const listing = result.data.listings.find(
          (l: any) => l.id === listingId,
        );

        if (!listing) throw new Error("Listing not found");

        setSellerAddress(listing.seller);
        setMintAddress(listing.mintAddress); // Changed from nftMint to mintAddress
      } catch (err: any) {
        setError("Failed to load listing details: " + err.message);
      }
    };

    fetchListingDetails();
  }, [isOpen, listingId]); // Only run when modal opens or listing changes

  // Direct Purchase (No seller approval needed - buyer handles it all)
  const handleBuy = async (retryCount = 0) => {
    if (!publicKey || !signTransaction) {
      setError("Please connect your wallet");
      return;
    }

    if (retryCount === 0) {
      setLoading(true);
      setError(null);
    }

    const maxRetries = 3;

    try {
      console.log("💰 Processing purchase...");
      console.log(`   Buyer: ${publicKey.toString()}`);
      console.log(`   Listing: ${listingId}`);

      // Request purchase transaction from backend
      const txResponse = await fetch(
        "http://localhost:8080/api/transactions/create-buy-tx",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listingId,
            buyerAddress: publicKey.toString(),
          }),
        },
      );

      if (!txResponse.ok) {
        const errData = await txResponse.json();
        throw new Error(
          errData.error || errData.message || "Failed to create transaction",
        );
      }

      const txData = await txResponse.json();
      if (!txData.success) {
        throw new Error(
          txData.error || txData.message || "Failed to create transaction",
        );
      }

      // Deserialize transaction
      const txBuffer = Buffer.from(txData.data.transaction, "base64");
      const transaction = Transaction.from(txBuffer);

      // Get fresh blockhash before signing
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("processed");
      transaction.recentBlockhash = blockhash;
      transaction.lastValidBlockHeight = lastValidBlockHeight;

      // Ensure feePayer is set (buyer should pay)
      if (!transaction.feePayer) {
        transaction.feePayer = publicKey;
      }

      if (transaction.instructions.length === 0) {
        throw new Error("Purchase transaction has no instructions");
      }

      console.log(`✅ Fresh blockhash: ${blockhash}`);
      console.log(`   feePayer: ${transaction.feePayer?.toBase58()}`);
      console.log(`   instructions: ${transaction.instructions.length}`);

      // Sign transaction
      console.log("📝 Waiting for wallet signature...");
      const signedTx = await signTransaction(transaction);
      console.log("✅ Transaction signed successfully");

      // Send to blockchain
      const signature = await connection.sendRawTransaction(
        signedTx.serialize(),
        {
          skipPreflight: true,
          maxRetries: 5,
          preflightCommitment: "processed",
        },
      );

      console.log(`✅ Purchase transaction sent: ${signature}`);
      console.log(`   Waiting for on-chain confirmation...`);

      // Wait for confirmation with improved timeout handling
      try {
        await connection.confirmTransaction(signature, "confirmed");
        console.log(`✅ Purchase confirmed on-chain!`);
      } catch (confirmError: any) {
        console.warn(
          `⏱️  Confirmation timeout, checking transaction status...`,
        );

        const txStatus = await connection.getSignatureStatus(signature);
        console.log(`Purchase transaction status:`, txStatus);

        if (
          txStatus.value?.confirmationStatus === null ||
          txStatus.value?.confirmationStatus === "finalized" ||
          txStatus.value?.confirmationStatus === "confirmed"
        ) {
          console.log(`✅ Purchase transaction is confirmed on-chain!`);
        } else if (txStatus.value?.err) {
          throw new Error(
            `Purchase failed on-chain: ${JSON.stringify(txStatus.value.err)}`,
          );
        }
      }

      console.log(`✅ Confirming purchase with backend...`);
      const confirmResponse = await fetch(
        "http://localhost:8080/api/transactions/confirm-purchase",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listingId,
            buyerAddress: publicKey.toString(),
            transactionHash: signature,
          }),
        },
      );

      const confirmData = await confirmResponse.json();
      if (!confirmResponse.ok || !confirmData.success) {
        throw new Error(
          confirmData.error ||
            confirmData.message ||
            "Failed to confirm purchase on backend",
        );
      }

      setError(null);
      alert(`✅ Purchase successful! Signature: ${signature.slice(0, 20)}...`);

      // Wait for blockchain to finalize, then refresh balance with aggressive retry
      console.log("💤 Waiting 2 seconds for blockchain finalization...");
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Fetch balance directly to verify change
      console.log("🔍 Fetching fresh balance directly...");
      try {
        const freshBalance = await connection.getBalance(
          publicKey,
          "finalized",
        );
        const freshBalanceSOL = freshBalance / 1e9;
        console.log(
          `📊 Fresh balance from blockchain: ${freshBalanceSOL.toFixed(4)} SOL`,
        );
      } catch (balErr) {
        console.error("❌ Failed to fetch fresh balance:", balErr);
      }

      console.log("🔄 Refreshing wallet balance with UI update...");
      let refreshed = false;
      for (let attempt = 0; attempt < 7; attempt++) {
        try {
          console.log(`📍 Refresh attempt ${attempt + 1}/7...`);
          if ((window as any).__refreshWalletBalance) {
            await (window as any).__refreshWalletBalance();
            console.log(`✅ Refresh function called successfully`);
            refreshed = true;
            break;
          } else {
            console.warn("⚠️  __refreshWalletBalance not available on window");
          }
        } catch (err) {
          console.error(`❌ Refresh attempt ${attempt + 1} error:`, err);
        }
        if (attempt < 6) {
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }

      if (!refreshed) {
        console.warn(
          "⚠️ Balance refresh function unavailable. Opening wallet to check manually.",
        );
      }

      setLoading(false);
      onClose();
      onSuccess?.();
    } catch (err: any) {
      const errorMsg = err.message || "";

      const isBlockhashError =
        errorMsg.includes("Blockhash not found") ||
        errorMsg.includes("blockhash") ||
        errorMsg.includes("too old");

      if (isBlockhashError && retryCount < maxRetries - 1) {
        console.log(
          `⏱️  Blockhash expired, retrying... (${retryCount + 1}/${maxRetries - 1})`,
        );
        setError(
          `⏱️  Transaction blockhash expired. Retrying... (${retryCount + 1}/${maxRetries - 1})`,
        );

        await new Promise((resolve) => setTimeout(resolve, 1000));
        return handleBuy(retryCount + 1);
      } else if (isBlockhashError) {
        setError(
          "⏱️ Transaction kept expiring. Please wait a moment and try again.",
        );
        setLoading(false);
      } else if (
        errorMsg.includes("confirmation timeout") ||
        errorMsg.includes("Confirmation timeout")
      ) {
        console.warn(`⚠️  Confirmation timeout detected...`);
        setError(`${errorMsg} - Purchase may still succeed, check your wallet`);
        setLoading(false);
      } else {
        setError(err.message || "Purchase transaction failed");
        setLoading(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
        <h2 className="text-2xl font-bold mb-4">💰 Confirm Purchase</h2>

        <div className="space-y-4 mb-6">
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-sm text-gray-600">NFT</p>
            <p className="font-semibold">{nftName}</p>
          </div>

          <div className="bg-amber-50 p-4 rounded border-2 border-amber-300">
            <p className="text-sm text-gray-600">Price</p>
            <p className="text-2xl font-bold text-amber-700">◎ {price}</p>
          </div>

          {sellerAddress && (
            <div className="bg-gray-50 p-3 rounded text-xs">
              <p className="text-gray-600">
                Seller:{" "}
                <code className="break-all">
                  {sellerAddress.slice(0, 12)}...
                </code>
              </p>
            </div>
          )}

          {publicKey && (
            <div className="bg-blue-50 p-3 rounded text-xs border border-blue-200">
              <p className="text-blue-800">
                ✅ Buying as:{" "}
                <code className="break-all">
                  {publicKey.toString().slice(0, 12)}...
                </code>
              </p>
            </div>
          )}

          {!publicKey && (
            <div className="bg-yellow-50 p-4 rounded border border-yellow-200">
              <p className="text-sm text-yellow-800">
                Please connect your wallet to continue
              </p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 p-4 rounded border border-red-200">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => handleBuy()}
            disabled={loading || !publicKey}
            className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold"
          >
            {loading ? "Processing..." : "Confirm Purchase"}
          </button>
        </div>
      </div>
    </div>
  );
}
