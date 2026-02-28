// src/app/components/QuickBuyModal.tsx
"use client";

import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import { useState } from "react";

interface QuickBuyModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  nftName: string;
  price: number;
  onSuccess?: () => void;
}

export default function QuickBuyModal({
  isOpen,
  onClose,
  listingId,
  nftName,
  price,
  onSuccess,
}: QuickBuyModalProps) {
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBuy = async () => {
    if (!publicKey || !signTransaction) {
      setError("Please connect your wallet");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Step 1: Request serialized transaction from backend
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
        throw new Error(errData.message || "Failed to create transaction");
      }

      const txData = await txResponse.json();
      if (!txData.success) {
        throw new Error(txData.message || "Failed to create transaction");
      }

      // Step 2: Deserialize transaction
      const txBuffer = Buffer.from(txData.data.transaction, "base64");
      const transaction = Transaction.from(txBuffer);

      // Step 3: User signs
      const signedTx = await signTransaction(transaction);

      // Step 4: Send to blockchain
      const signature = await connection.sendRawTransaction(
        signedTx.serialize(),
      );

      // Step 5: Wait for confirmation
      await connection.confirmTransaction(signature, "confirmed");

      // Step 6: Confirm with backend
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

      if (!confirmResponse.ok) {
        throw new Error("Failed to confirm purchase");
      }

      alert(`🎉 Purchase successful!`);
      onClose();
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || "Transaction failed");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
        <h2 className="text-2xl font-bold mb-4">Confirm Purchase</h2>

        <div className="space-y-4 mb-6">
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-sm text-gray-600">NFT</p>
            <p className="font-semibold">{nftName}</p>
          </div>

          <div className="bg-green-50 p-4 rounded border-2 border-green-200">
            <p className="text-sm text-gray-600">Price</p>
            <p className="text-2xl font-bold text-green-600">{price} SOL</p>
          </div>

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
            onClick={handleBuy}
            disabled={loading || !publicKey}
            className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold"
          >
            {loading ? "Processing..." : "Buy Now"}
          </button>
        </div>
      </div>
    </div>
  );
}
