"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { useWallet } from "@solana/wallet-adapter-react";
import Link from "next/link";
import Header from "@/components/Header";
import { API_URL } from "@/config";

interface NFT {
  id: string;
  mintAddress: string;
  name: string;
  image?: string;
  owner: string;
  description?: string;
}

interface Bid {
  id: string;
  bidder: string;
  amount: number;
  timestamp: string;
}

interface Auction {
  id: string;
  nftId: string;
  seller: string;
  minimumBidAmount: number;
  endTime: string;
  highestBidder: string | null;
  highestBidAmount: number | null;
  isActive: boolean;
  nft: NFT;
  bids: Bid[];
}

export default function AuctionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { publicKey } = useWallet();
  const auctionId = params.auctionId as string;

  const [auction, setAuction] = useState<Auction | null>(null);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState("");
  const [bidding, setBidding] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "warning" | "info" | "success";
    text: string;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    fetchAuction();
    const interval = setInterval(() => {
      if (auction) {
        updateTimeLeft(auction.endTime);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [auctionId, auction?.endTime]);

  const fetchAuction = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/auctions/${auctionId}`);
      const data = await response.json();

      if (data.success) {
        setAuction(data.data);
        updateTimeLeft(data.data.endTime);
        setMessage(null);
      } else {
        setMessage({
          type: "error",
          text: `❌ ${data.message || "Failed to fetch auction"}`,
        });
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: `❌ ${err instanceof Error ? err.message : "An error occurred"}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const updateTimeLeft = (endTime: string) => {
    const now = new Date();
    const end = new Date(endTime);
    const diff = end.getTime() - now.getTime();

    if (diff < 0) {
      setTimeLeft("Ended");
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    if (days > 0) {
      setTimeLeft(`${days}d ${hours}h ${minutes}m ${seconds}s`);
    } else if (hours > 0) {
      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    } else if (minutes > 0) {
      setTimeLeft(`${minutes}m ${seconds}s`);
    } else {
      setTimeLeft(`${seconds}s`);
    }
  };

  const handleBid = async () => {
    if (!publicKey) {
      setMessage({
        type: "info",
        text: "ℹ️ Please connect your wallet to place a bid",
      });
      return;
    }

    const amount = parseFloat(bidAmount);
    if (!amount || amount <= 0) {
      setMessage({
        type: "warning",
        text: "⚠️ Please enter a valid bid amount",
      });
      return;
    }

    if (
      auction &&
      amount <= (auction.highestBidAmount || auction.minimumBidAmount)
    ) {
      setMessage({
        type: "info",
        text: `ℹ️ Bid must be higher than ◎ ${auction.highestBidAmount || auction.minimumBidAmount}`,
      });
      return;
    }

    try {
      setBidding(true);
      setMessage(null);

      // TODO: Implement actual bidding logic with Solana transaction
      // const response = await fetch(`${API_URL}/auctions/${auctionId}/bid`, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     bidder: publicKey.toString(),
      //     amount,
      //   }),
      // });

      // if (!response.ok) throw new Error('Failed to place bid');

      setMessage({
        type: "info",
        text: "ℹ️ Bidding functionality coming soon",
      });
      setBidAmount("");
      // await fetchAuction(); // Refresh auction data
    } catch (err) {
      setMessage({
        type: "error",
        text: `❌ ${err instanceof Error ? err.message : "Failed to place bid"}`,
      });
    } finally {
      setBidding(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-amber-900/20 to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-4">
            Auction not found
          </h1>
          <Link
            href="/auctions"
            className="text-amber-400 hover:text-amber-300"
          >
            Back to auctions
          </Link>
        </div>
      </div>
    );
  }

  const isEnded = timeLeft === "Ended";
  const isUserSeller = publicKey?.toString() === auction.seller;
  const isUserHighestBidder = publicKey?.toString() === auction.highestBidder;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-amber-900/20 to-gray-900">
      <Header />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Breadcrumb */}
        <Link
          href="/auctions"
          className="text-amber-400 hover:text-amber-300 mb-8"
        >
          ← Back to Auctions
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
          {/* Left: NFT Image */}
          <div>
            <div className="bg-gray-800 rounded-lg overflow-hidden sticky top-24">
              <div className="relative aspect-square bg-gray-700">
                {auction.nft.image ? (
                  <Image
                    src={auction.nft.image}
                    alt={auction.nft.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-gray-400">No image available</span>
                  </div>
                )}
              </div>

              {/* Auction Status Badge */}
              <div className="bg-gray-800 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    {isEnded ? (
                      <div className="text-red-500 font-bold text-lg">
                        Auction Ended
                      </div>
                    ) : (
                      <div>
                        <div className="text-gray-400 text-sm">
                          Time Remaining
                        </div>
                        <div className="text-amber-400 font-bold text-xl">
                          {timeLeft}
                        </div>
                      </div>
                    )}
                  </div>
                  <div
                    className={`px-4 py-2 rounded-full font-bold ${
                      isEnded
                        ? "bg-gray-600 text-gray-300"
                        : "bg-amber-600 text-white"
                    }`}
                  >
                    {isEnded ? "✓ Ended" : "🔨 Active"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Auction Details */}
          <div>
            {/* NFT Details */}
            <div className="mb-8">
              <h1 className="text-4xl font-bold text-white mb-2">
                {auction.nft.name}
              </h1>
              {auction.nft.description && (
                <p className="text-gray-400 mb-4 text-lg">
                  {auction.nft.description}
                </p>
              )}

              <div className="flex items-center gap-2 text-gray-400 mb-4">
                <span>Seller:</span>
                <span className="font-mono text-amber-400">
                  {auction.seller.slice(0, 8)}...{auction.seller.slice(-8)}
                </span>
              </div>
            </div>

            {/* Bid Information */}
            <div className="bg-gradient-to-br from-amber-900/30 to-orange-900/30 rounded-lg p-6 mb-8 border border-amber-700/50">
              <div className="mb-6">
                <div className="text-gray-400 text-sm mb-2">Starting Bid</div>
                <div className="text-3xl font-bold text-amber-400">
                  ◎ {auction.minimumBidAmount.toFixed(2)}
                </div>
              </div>

              {auction.highestBidAmount && (
                <>
                  <div className="border-t border-amber-700/30 pt-6">
                    <div className="text-gray-400 text-sm mb-2">
                      Current Highest Bid
                    </div>
                    <div className="text-4xl font-bold text-white mb-2">
                      ◎ {auction.highestBidAmount.toFixed(2)}
                    </div>
                    {auction.highestBidder && (
                      <div className="text-gray-400 text-sm">
                        By:{" "}
                        <span className="font-mono text-amber-400">
                          {auction.highestBidder.slice(0, 8)}...
                        </span>
                        {isUserHighestBidder && (
                          <span className="ml-2 text-amber-400 font-bold">
                            (You)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Bidding Section */}
            {!isEnded && !isUserSeller && (
              <div className="mb-8">
                <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
                  <h3 className="text-white font-bold text-lg mb-4">
                    Place a Bid
                  </h3>

                  <div className="mb-4">
                    <label className="block text-gray-400 text-sm mb-2">
                      Bid Amount (SOL)
                    </label>
                    <input
                      type="number"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder={
                        auction.highestBidAmount
                          ? `Min: ${(auction.highestBidAmount + 0.1).toFixed(2)}`
                          : `Min: ${(auction.minimumBidAmount + 0.1).toFixed(2)}`
                      }
                      step="0.1"
                      min="0"
                      className="w-full bg-gray-700 text-white rounded-lg px-4 py-2 border border-gray-600 focus:border-amber-500 outline-none"
                      disabled={bidding}
                    />
                  </div>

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

                  <button
                    onClick={handleBid}
                    disabled={bidding || !publicKey}
                    className={`w-full py-3 rounded-lg font-bold transition ${
                      bidding || !publicKey
                        ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                        : "bg-amber-600 text-white hover:bg-amber-700"
                    }`}
                  >
                    {bidding
                      ? "Placing Bid..."
                      : publicKey
                        ? "🔨 Place Bid"
                        : "Connect Wallet"}
                  </button>

                  {!publicKey && (
                    <p className="text-gray-400 text-sm mt-2">
                      Connect your wallet to place a bid
                    </p>
                  )}
                </div>
              </div>
            )}

            {isUserSeller && (
              <div className="bg-blue-900/30 border border-blue-500/50 rounded-lg p-4 mb-8">
                <p className="text-blue-300">You are the seller of this item</p>
              </div>
            )}

            {isEnded && (
              <div className="bg-gray-800 rounded-lg p-4 mb-8">
                <p className="text-gray-300">
                  {auction.highestBidder
                    ? `Won by: ${auction.highestBidder.slice(0, 8)}... for ◎ ${auction.highestBidAmount}`
                    : "No bids were placed"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bid History */}
        {auction.bids && auction.bids.length > 0 && (
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <h3 className="text-white font-bold text-lg mb-6">Bid History</h3>

            <div className="space-y-4">
              {auction.bids
                .sort(
                  (a, b) =>
                    new Date(b.timestamp).getTime() -
                    new Date(a.timestamp).getTime(),
                )
                .map((bid, index) => (
                  <div
                    key={bid.id}
                    className="flex justify-between items-center p-3 bg-gray-700 rounded"
                  >
                    <div>
                      <div className="text-white font-medium">
                        #{auction.bids.length - index} Bid
                      </div>
                      <div className="text-gray-400 text-sm">
                        {bid.bidder.slice(0, 8)}...{bid.bidder.slice(-8)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-amber-400 font-bold">
                        ◎ {bid.amount.toFixed(2)}
                      </div>
                      <div className="text-gray-400 text-sm">
                        {new Date(bid.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
