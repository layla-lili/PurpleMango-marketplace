"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
  bids?: any[];
}

interface AuctionResponse {
  success: boolean;
  data: {
    auctions: Auction[];
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export default function AuctionsPage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  useEffect(() => {
    fetchAuctions();
  }, [page]);

  const fetchAuctions = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/auctions?page=${page}&limit=12`);
      const data: AuctionResponse = await response.json();

      if (data.success) {
        setAuctions(data.data.auctions);
        setTotalPages(data.data.pages);
      }
    } catch (error) {
      console.error("Failed to fetch auctions:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatTimeLeft = (endTime: string) => {
    const now = new Date();
    const end = new Date(endTime);
    const diff = end.getTime() - now.getTime();

    if (diff < 0) return "Ended";

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);

    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${minutes}m left`;
    return `${minutes}m left`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-amber-900/20 to-gray-900">
        <Header />
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-amber-900/20 to-gray-900">
      <Header />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-2">
            🔨 Live Auctions
          </h1>
          <p className="text-gray-400">
            Bid on exclusive NFTs and win amazing items!
          </p>
        </div>

        {auctions.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 text-lg mb-4">
              No active auctions at the moment
            </p>
            <Link
              href="/explore"
              className="inline-block px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition"
            >
              Browse Listings
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
              {auctions.map((auction) => (
                <Link key={auction.id} href={`/auctions/${auction.id}`}>
                  <div className="bg-gray-800/50 rounded-lg overflow-hidden hover:transform hover:scale-105 transition cursor-pointer border border-amber-600/30">
                    {/* Image */}
                    <div className="relative h-48 bg-gray-700">
                      {auction.nft.image ? (
                        <Image
                          src={auction.nft.image}
                          alt={auction.nft.name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-600 flex items-center justify-center">
                          <span className="text-gray-400">No image</span>
                        </div>
                      )}
                      {/* Auction Badge */}
                      <div className="absolute top-2 right-2 bg-amber-600 text-white px-3 py-1 rounded-full text-sm font-bold">
                        🔨 AUCTION
                      </div>
                      {/* Time Left Badge */}
                      <div className="absolute bottom-2 left-2 bg-black bg-opacity-75 text-white px-3 py-1 rounded text-sm">
                        ⏱️ {formatTimeLeft(auction.endTime)}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-4">
                      <h3 className="text-white font-semibold mb-1 truncate">
                        {auction.nft.name}
                      </h3>

                      {/* Bid Info */}
                      <div className="mb-4 p-3 bg-amber-900/20 border border-amber-600/30 rounded">
                        <p className="text-amber-300 text-xs font-semibold">
                          {auction.highestBidAmount
                            ? "Current Bid"
                            : "Starting Bid"}
                        </p>
                        <p className="text-amber-300 font-bold text-lg">
                          ◎{" "}
                          {auction.highestBidAmount || auction.minimumBidAmount}
                        </p>
                        {auction.highestBidder && (
                          <p className="text-gray-400 text-xs mt-1">
                            Led by: {auction.highestBidder.slice(0, 8)}...
                          </p>
                        )}
                      </div>

                      {/* Bid Count */}
                      <p className="text-gray-400 text-sm">
                        {auction.bids?.length || 0} bids
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 bg-amber-600/20 border border-amber-600/50 text-amber-300 rounded hover:bg-amber-600/30 disabled:opacity-50 transition"
                >
                  Previous
                </button>
                <span className="px-4 py-2 text-amber-300 font-semibold">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages}
                  className="px-4 py-2 bg-amber-600/20 border border-amber-600/50 text-amber-300 rounded hover:bg-amber-600/30 disabled:opacity-50 transition"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
