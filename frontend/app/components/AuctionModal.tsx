"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { API_URL } from "@/config";

interface AuctionModalProps {
  isOpen: boolean;
  nftId: string;
  nftMint: string;
  nftName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AuctionModal({
  isOpen,
  nftId,
  nftMint,
  nftName,
  onClose,
  onSuccess,
}: AuctionModalProps) {
  const { publicKey } = useWallet();
  const [minimumBid, setMinimumBid] = useState("");
  const [durationHours, setDurationHours] = useState("24");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "warning" | "info" | "success";
    text: string;
  } | null>(null);

  const handleCreateAuction = async () => {
    if (!publicKey) {
      setMessage({
        type: "info",
        text: "ℹ️ Please connect your wallet to create an auction",
      });
      return;
    }

    const minBid = parseFloat(minimumBid);
    const duration = parseInt(durationHours);

    if (!minBid || minBid <= 0) {
      setMessage({
        type: "warning",
        text: "⚠️ Please enter a valid minimum bid amount",
      });
      return;
    }

    if (!duration || duration <= 0) {
      setMessage({
        type: "warning",
        text: "⚠️ Please enter a valid auction duration",
      });
      return;
    }

    try {
      setLoading(true);
      setMessage(null);

      const response = await fetch(`${API_URL}/auctions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mintAddress: nftMint,
          seller: publicKey.toString(),
          minimumBidAmount: minBid,
          durationHours: duration,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create auction");
      }

      setMessage({
        type: "success",
        text: `✅ Auction created successfully for ${nftName}!`,
      });

      setMinimumBid("");
      setDurationHours("24");

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1500);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "An error occurred";

      // Check if it's a temporary NFT error
      if (
        errorMsg.includes("temporary") ||
        errorMsg.includes("not yet minted")
      ) {
        setMessage({
          type: "warning",
          text: "⚠️ This NFT must be minted on-chain before creating an auction",
        });
      } else if (
        errorMsg.includes("already") ||
        errorMsg.includes("active listing")
      ) {
        setMessage({
          type: "info",
          text: "ℹ️ Cancel the existing listing before creating an auction",
        });
      } else {
        setMessage({
          type: "error",
          text: `❌ ${errorMsg}`,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-900 rounded-lg shadow-xl border border-amber-600/50 p-6 max-w-md w-full mx-4">
        <h2 className="text-2xl font-bold text-white mb-4">
          🔨 Create Auction
        </h2>

        <div className="mb-6 p-4 bg-slate-800 rounded-lg">
          <p className="text-gray-400 text-sm">NFT</p>
          <p className="text-white font-semibold">{nftName}</p>
          <p className="text-gray-500 text-xs mt-1">{nftMint}</p>
        </div>

        {/* Minimum Bid */}
        <div className="mb-4">
          <label className="block text-gray-300 text-sm font-medium mb-2">
            Minimum Bid Amount (SOL)
          </label>
          <input
            type="number"
            value={minimumBid}
            onChange={(e) => setMinimumBid(e.target.value)}
            placeholder="0.1"
            step="0.1"
            min="0"
            disabled={loading}
            className="w-full bg-slate-800 text-white rounded-lg px-4 py-2 border border-slate-700 focus:border-amber-500 outline-none disabled:opacity-50"
          />
          <p className="text-gray-500 text-xs mt-1">
            Bidders must bid at least this amount to start
          </p>
        </div>

        {/* Duration */}
        <div className="mb-4">
          <label className="block text-gray-300 text-sm font-medium mb-2">
            Auction Duration (Hours)
          </label>
          <select
            value={durationHours}
            onChange={(e) => setDurationHours(e.target.value)}
            disabled={loading}
            className="w-full bg-slate-800 text-white rounded-lg px-4 py-2 border border-slate-700 focus:border-amber-500 outline-none disabled:opacity-50"
          >
            <option value="1">1 hour</option>
            <option value="6">6 hours</option>
            <option value="12">12 hours</option>
            <option value="24">24 hours</option>
            <option value="48">48 hours</option>
            <option value="72">3 days</option>
            <option value="168">1 week</option>
          </select>
        </div>

        {/* Error Message */}
        {message && (
          <div
            className={`mb-4 p-3 rounded-lg border ${
              message.type === "error"
                ? "bg-red-900/30 border-red-500/50"
                : message.type === "warning"
                  ? "bg-amber-900/30 border-amber-500/50"
                  : message.type === "info"
                    ? "bg-blue-900/30 border-blue-500/50"
                    : "bg-green-900/30 border-green-500/50"
            }`}
          >
            <p
              className={`text-sm ${
                message.type === "error"
                  ? "text-red-300"
                  : message.type === "warning"
                    ? "text-amber-300"
                    : message.type === "info"
                      ? "text-blue-300"
                      : "text-green-300"
              }`}
            >
              {message.text}
            </p>
          </div>
        )}

        {/* Summary */}
        <div className="mb-6 p-3 bg-amber-900/20 border border-amber-700/50 rounded-lg">
          <p className="text-gray-400 text-xs mb-2">Auction Summary:</p>
          <p className="text-amber-300 text-sm">
            Starting bid:{" "}
            <span className="font-bold">◎ {minimumBid || "0"}</span>
          </p>
          <p className="text-amber-300 text-sm">
            Duration: <span className="font-bold">{durationHours} hours</span>
          </p>
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 disabled:opacity-50 transition font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleCreateAuction}
            disabled={loading || !minimumBid || !durationHours}
            className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 transition font-bold"
          >
            {loading ? "🔨 Creating..." : "🔨 Create Auction"}
          </button>
        </div>
      </div>
    </div>
  );
}
