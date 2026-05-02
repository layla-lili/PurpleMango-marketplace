"use client";

import { useStats } from "@/hooks/useStats";
import { lamportsToSol } from "@/lib/utils";

/**
 * Stats bar showing platform metrics:
 * - Active listings count
 * - Total sales count
 * - Total volume in SOL
 */
export function StatsBar() {
  const { activeListings, totalSales, totalVolume, isLoading } = useStats();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-12">
      {/* Active Listings */}
      <div className="bg-surface border border-border-color rounded-lg p-6">
        <div className="text-4xl font-bold text-primary mb-2">
          {isLoading ? "—" : activeListings.toLocaleString()}
        </div>
        <p className="text-sm text-muted">Active Listings</p>
      </div>

      {/* Total Sales */}
      <div className="bg-surface border border-border-color rounded-lg p-6">
        <div className="text-4xl font-bold text-secondary mb-2">
          {isLoading ? "—" : totalSales.toLocaleString()}
        </div>
        <p className="text-sm text-muted">Total Sales</p>
      </div>

      {/* Total Volume */}
      <div className="bg-surface border border-border-color rounded-lg p-6">
        <div className="text-4xl font-bold text-success mb-2">
          {isLoading ? "—" : `${lamportsToSol(totalVolume).toFixed(1)} SOL`}
        </div>
        <p className="text-sm text-muted">Total Volume</p>
      </div>
    </div>
  );
}
