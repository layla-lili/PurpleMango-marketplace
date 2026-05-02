"use client";

import { useState } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { NFTCard } from "@/components/nft/NFTCard";
import { Listing } from "@/types";
import { Skeleton } from "@/components/ui/Skeleton";

function NFTGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex flex-col space-y-3">
          <Skeleton className="h-62.5 w-full rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-50" />
            <Skeleton className="h-4 w-37.5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NFTGrid() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState<string>("all");
  const [sort, setSort] = useState<string>("recent");

  const limit = 12;
  const offset = (page - 1) * limit;

  const { data, error, isLoading } = useSWR(
    ["/listings", offset, limit, type, sort],
    () =>
      api.getListings({
        offset: offset.toString(),
        limit: limit.toString(),
        type: type === "all" ? "" : type,
        sort,
      }),
  );

  const listings: Listing[] = data?.listings || [];
  const total = data?.total || 0;
  const hasMore = offset + limit < total;

  return (
    <div className="space-y-6">
      {/* Filters & Sort */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-2 bg-surface p-1 rounded-full border border-border-color">
          {["all", "collectible", "membership", "license"].map((t) => (
            <button
              key={t}
              onClick={() => {
                setType(t);
                setPage(1);
              }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${
                type === t
                  ? "bg-primary text-white"
                  : "text-muted hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="bg-surface border border-border-color text-white text-sm rounded-lg focus:ring-primary focus:border-primary block p-2.5"
        >
          <option value="recent">Recently Listed</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {/* Grid */}
      {isLoading ? (
        <NFTGridSkeleton count={limit} />
      ) : error ? (
        <div className="text-center py-12 text-muted">Failed to load NFTs.</div>
      ) : listings.length === 0 ? (
        <div className="text-center py-12 text-muted">
          No NFTs found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {listings.map((listing, index) => (
            <NFTCard
              key={listing.signature || listing.mint || String(index)}
              listing={listing}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {total > 0 && (
        <div className="flex justify-center gap-4 pt-8">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-6 py-2 rounded-full border border-border-color hover:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!hasMore}
            className="px-6 py-2 rounded-full border border-border-color hover:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
