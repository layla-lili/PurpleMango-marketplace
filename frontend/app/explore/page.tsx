// src/app/explore/page.tsx
"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import NFTCard from "@/components/NFTCard";
import Link from "next/link";

interface NFT {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  listing?: {
    id: string;
    price: number;
    isActive: boolean;
    seller?: string;
  };
}

const COLLECTIONS = [
  { label: "All Collections", value: "all" },
  { label: "🍵 Tea Art", value: "tea_art" },
  { label: "🎮 Gaming", value: "gaming" },
  { label: "🎵 Music", value: "music" },
  { label: "🎨 Digital Art", value: "art" },
  { label: "🌍 General", value: "general" },
];

const RARITIES = [
  { label: "All Rarities", value: "all" },
  { label: "Common", value: "common" },
  { label: "Uncommon", value: "uncommon" },
  { label: "Rare", value: "rare" },
  { label: "Epic", value: "epic" },
  { label: "Legendary", value: "legendary" },
];

export default function ExplorePage() {
  const [nfts, setNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCollection, setSelectedCollection] = useState("all");
  const [selectedRarity, setSelectedRarity] = useState("all");
  const limit = 12;

  useEffect(() => {
    fetchNFTs();
  }, [page, selectedCollection, selectedRarity]);

  const fetchNFTs = async () => {
    setLoading(true);
    try {
      // Build query params
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      if (selectedCollection !== "all") {
        params.append("collection", selectedCollection);
      }
      if (selectedRarity !== "all") {
        params.append("rarity", selectedRarity);
      }

      // Fetch NFTs
      const nftResponse = await fetch(
        `http://localhost:8080/api/nfts?${params}`,
      );
      if (!nftResponse.ok) {
        throw new Error(`API error: ${nftResponse.status}`);
      }
      const nftData = await nftResponse.json();
      const nftList = nftData?.data?.nfts || [];
      const pages = nftData?.data?.pages || 1;

      // Fetch ALL listings (no pagination) to ensure we get all active listings
      // even if NFTs are paginated
      const listingsResponse = await fetch(
        "http://localhost:8080/api/listings?limit=1000",
      );
      const listingsData = await listingsResponse.json();
      const listings = listingsData?.data?.listings || [];

      // Map listings to NFTs by nftId
      const listingMap = new Map(listings.map((l: any) => [l.nftId, l]));

      // Combine NFT and listing data
      const nftsWithListings = nftList.map((nft: any) => ({
        ...nft,
        listing: listingMap.get(nft.id),
      }));

      setNfts(nftsWithListings);
      setTotalPages(pages);
    } catch (error) {
      console.error("Error fetching NFTs:", error);
      setNfts([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (
    filterType: "collection" | "rarity",
    value: string,
  ) => {
    if (filterType === "collection") {
      setSelectedCollection(value);
    } else {
      setSelectedRarity(value);
    }
    setPage(1); // Reset to page 1 when filter changes
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-2">
              Explore NFTs
            </h1>
            <p className="text-gray-400">
              Discover and collect unique digital assets
            </p>
          </div>
          <Link
            href="/submit"
            className="bg-gradient-to-r from-amber-600 to-orange-500 text-white px-6 py-3 rounded-lg hover:from-amber-700 hover:to-orange-600 transition"
          >
            Submit NFT
          </Link>
        </div>

        {/* Filter Section */}
        <div className="bg-slate-800 rounded-lg shadow-md p-6 mb-8 border border-amber-600/30">
          <h2 className="text-lg font-semibold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-4">
            Filters
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Collection Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Collection
              </label>
              <div className="flex flex-wrap gap-2">
                {COLLECTIONS.map((col) => (
                  <button
                    key={col.value}
                    onClick={() => handleFilterChange("collection", col.value)}
                    className={`px-4 py-2 rounded-lg font-medium transition ${
                      selectedCollection === col.value
                        ? "bg-gradient-to-r from-amber-600 to-orange-500 text-white"
                        : "bg-slate-700 text-gray-300 hover:bg-slate-600 border border-amber-600/30"
                    }`}
                  >
                    {col.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Rarity Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Rarity
              </label>
              <div className="flex flex-wrap gap-2">
                {RARITIES.map((rarity) => (
                  <button
                    key={rarity.value}
                    onClick={() => handleFilterChange("rarity", rarity.value)}
                    className={`px-4 py-2 rounded-lg font-medium transition ${
                      selectedRarity === rarity.value
                        ? "bg-gradient-to-r from-amber-600 to-orange-500 text-white"
                        : "bg-slate-700 text-gray-300 hover:bg-slate-600 border border-amber-600/30"
                    }`}
                  >
                    {rarity.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
            <p className="mt-4 text-gray-400">Loading NFTs...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && nfts.length === 0 && (
          <div className="text-center py-12 bg-slate-800 rounded-lg shadow border border-amber-600/30">
            <p className="text-gray-300 text-lg mb-4">No NFTs found</p>
            <Link
              href="/submit"
              className="text-amber-400 hover:text-amber-300 font-semibold"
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
                  key={nft.id}
                  id={nft.id}
                  mintAddress={nft.mintAddress}
                  name={nft.name}
                  image={nft.image}
                  listing={nft.listing}
                  onBuySuccess={() => fetchNFTs()}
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
