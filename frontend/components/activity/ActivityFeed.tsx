"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { Sale } from "@/types";
import { lamportsToSol, truncateAddress } from "@/lib/utils";

/**
 * Live activity ticker showing recent NFT sales and transactions
 * Scrolls recent events horizontally
 */
export function ActivityFeed() {
  const { data: sales, isLoading } = useSWR<Sale[]>(
    "/sales",
    () => api.getSales({}),
    {
      refreshInterval: 5_000, // Poll every 5s for latest sales
      revalidateOnFocus: false,
    },
  );

  const [scrollPosition, setScrollPosition] = useState(0);

  // Auto-scroll effect
  useEffect(() => {
    if (!sales || sales.length === 0) return;

    const timer = setInterval(() => {
      setScrollPosition((prev) => (prev + 1) % (sales.length || 1));
    }, 4_000); // Rotate event every 4 seconds

    return () => clearInterval(timer);
  }, [sales]);

  if (isLoading || !sales || sales.length === 0) {
    return (
      <div className="animate-pulse">
        <div className="h-16 bg-surface rounded-lg border border-border-color" />
      </div>
    );
  }

  const displayedEvent = sales[scrollPosition % sales.length];

  if (!displayedEvent) {
    return (
      <div className="animate-pulse">
        <div className="h-16 bg-surface rounded-lg border border-border-color" />
      </div>
    );
  }

  return (
    <div className="bg-surface border border-border-color rounded-lg p-4 overflow-hidden">
      <div className="flex items-center gap-3">
        {/* Pulse indicator */}
        <div className="flex items-center gap-2 min-w-fit">
          <div className="w-2 h-2 bg-success rounded-full animate-pulse" />
          <span className="text-xs font-medium text-success uppercase tracking-wide">
            Live
          </span>
        </div>

        {/* Activity message - scrolling */}
        <div className="flex-1 overflow-hidden">
          <div className="truncate text-sm text-white">
            <span className="font-medium">
              {truncateAddress(displayedEvent.seller)}
            </span>
            <span className="text-muted mx-2">sold</span>
            <span className="font-medium">
              {displayedEvent.nft?.name || "NFT"}
            </span>
            <span className="text-muted mx-2">for</span>
            <span className="font-medium text-primary">
              {lamportsToSol(displayedEvent.price)} SOL
            </span>
          </div>
        </div>

        {/* Pagination dots */}
        <div className="flex gap-1 min-w-fit">
          {sales.slice(0, Math.min(5, sales.length)).map((_, idx) => (
            <div
              key={idx}
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                idx === scrollPosition % sales.length
                  ? "bg-primary"
                  : "bg-border-color"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
