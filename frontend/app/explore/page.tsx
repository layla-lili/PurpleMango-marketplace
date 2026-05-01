"use client";

import React, { useState } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { NFTCard } from "@/components/nft/NFTCard";
import ExploreLoading from "./loading";
import { Listing } from "@/types";

export default function ExplorePage() {
  const [filterType, setFilterType] = useState("all");

  // Refresh listings every 30 seconds
  const {
    data: listings,
    error,
    isLoading,
  } = useSWR<Listing[]>("/api/listings", () => api.getListings(), {
    refreshInterval: 30_000,
  });

  if (isLoading) return <ExploreLoading />;

  if (error) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-white mb-4">
          Failed to load marketplace
        </h2>
        <p className="text-muted">Is the Go backend running on port 8080?</p>
      </div>
    );
  }

  // Filter local logic for MVP
  const filteredListings =
    listings?.filter((item) => {
      if (filterType === "all") return true;
      return item.nft?.utilityType === filterType;
    }) || [];

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header & Controls */}
      <div className="mb-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold text-white">
            Explore Market
          </h1>
          <p className="text-muted mt-1">
            Discover unique phygital items and utility NFTs
          </p>
        </div>

        {/* Filter Pills implementation */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface border border-border-color p-2">
          {["all", "collectible", "membership", "license"].map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`rounded-lg px-4 py-2 text-sm font-medium capitalize transition-colors ${
                filterType === type
                  ? "bg-primary text-white"
                  : "text-muted hover:bg-white/5 hover:text-white"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredListings.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 px-4 mt-8 rounded-2xl border border-dashed border-border-color">
          <div className="text-4xl mb-4">🥭</div>
          <h3 className="text-xl font-medium text-white">No listings found</h3>
          <p className="text-muted mb-6 text-center">
            There are no NFTs matching your criteria currently for sale.
          </p>
          <a
            href="/mint"
            className="bg-primary hover:bg-primary/90 text-white px-6 py-2 rounded-full font-medium transition-colors"
          >
            Be the first to mint
          </a>
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredListings.map((listing) => (
          <NFTCard key={listing.mint} listing={listing} />
        ))}
      </div>
    </div>
  );
}
