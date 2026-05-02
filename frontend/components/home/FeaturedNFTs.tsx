"use client";

import useSWR from "swr";
import { api } from "@/lib/api";
import { Listing } from "@/types";
import { NFTCard } from "@/components/nft/NFTCard";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Featured NFTs section showing:
 * - Recently listed (left side)
 * - Highest price (right side)
 */
export function FeaturedNFTs() {
  const { data, isLoading, error } = useSWR(
    "/featured",
    () =>
      api.getListings({
        limit: "24", // Fetch enough to get top 6 + recent 6
        offset: "0",
      }),
    {
      revalidateOnFocus: false,
      refreshInterval: 30_000, // Update every 30s
    },
  );

  const allListings = data?.listings || [];

  // Separate into recent (sorted by most recent) and highest price
  const recentListings = allListings.slice(0, 6); // Already sorted by recent in API
  const highestPrice = [...allListings]
    .sort((a, b) => b.price - a.price)
    .slice(0, 6);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div>
          <div className="h-8 bg-surface rounded w-48 mb-6 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col space-y-3">
                <Skeleton className="h-62.5 w-full rounded-2xl" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-50" />
                  <Skeleton className="h-4 w-37.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="h-8 bg-surface rounded w-48 mb-6 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col space-y-3">
                <Skeleton className="h-62.5 w-full rounded-2xl" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-50" />
                  <Skeleton className="h-4 w-37.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || allListings.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted">
          No featured NFTs available yet. Check back soon!
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
      {/* Recently Listed */}
      <div>
        <h3 className="font-heading text-2xl font-bold text-white mb-6">
          Recently Listed
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {recentListings.map((listing: Listing) => (
            <NFTCard key={listing.id} listing={listing} />
          ))}
        </div>
      </div>

      {/* Highest Price */}
      <div>
        <h3 className="font-heading text-2xl font-bold text-white mb-6">
          Highest Price
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {highestPrice.map((listing: Listing) => (
            <NFTCard key={listing.id} listing={listing} />
          ))}
        </div>
      </div>
    </div>
  );
}
