// src/app/explore/page.tsx
"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import NFTCard from "@/components/NFTCard";
import Link from "next/link";

interface NFT {
  mintAddress: string;
  name?: string;
  image?: string;
  price?: number;
}

export default function ExplorePage() {
  const [nfts, setNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 12;

  useEffect(() => {
    fetchNFTs();
  }, [page]);

  const fetchNFTs = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `http://localhost:8080/api/nfts?page=${page}&limit=${limit}`,
      );
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
      const data = await response.json();
      // Backend returns { success: true, data: { nfts: [...], pages: X, total: Y } }
      const nfts = data?.data?.nfts || [];
      const pages = data?.data?.pages || 1;
      setNfts(nfts);
      setTotalPages(pages);
    } catch (error) {
      console.error("Error fetching NFTs:", error);
      setNfts([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              Explore NFTs
            </h1>
            <p className="text-gray-600">
              Discover and collect unique digital assets
            </p>
          </div>
          <Link
            href="/submit"
            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition"
          >
            Submit NFT
          </Link>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
            <p className="mt-4 text-gray-600">Loading NFTs...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && nfts.length === 0 && (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-600 text-lg mb-4">No NFTs found</p>
            <Link
              href="/submit"
              className="text-purple-600 hover:text-purple-700 font-semibold"
            >
              Submit your first NFT →
            </Link>
          </div>
        )}

        {/* NFT Grid */}
        {!loading && nfts.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {nfts.map((nft) => (
                <NFTCard
                  key={nft.mintAddress}
                  mintAddress={nft.mintAddress}
                  name={nft.name}
                  image={nft.image}
                  price={nft.price}
                />
              ))}
            </div>

            {/* Pagination */}
            <div className="flex justify-center gap-4 mt-12">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:bg-gray-400 transition"
              >
                ← Previous
              </button>
              <div className="flex items-center text-gray-600 font-semibold">
                Page {page} of {totalPages}
              </div>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:bg-gray-400 transition"
              >
                Next →
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
