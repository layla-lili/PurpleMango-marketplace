"use client";

import { NFTGrid } from "@/components/nft/NFTGrid";

export default function ExplorePage() {
  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-heading text-3xl font-bold text-white">
          Explore Market
        </h1>
        <p className="text-muted mt-1">
          Discover unique phygital items and utility NFTs
        </p>
      </div>

      {/* NFT Grid with filters, sorting, and pagination */}
      <NFTGrid />
    </div>
  );
}
