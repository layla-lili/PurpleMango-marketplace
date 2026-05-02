"use client";

import useSWR from "swr";
import { api } from "@/lib/api";
import { Sale } from "@/types";
import { lamportsToSol, truncateAddress } from "@/lib/utils";

interface SalesResponse {
  sales: Sale[];
  count: number;
}

export default function ActivityPage() {
  const { data, isLoading, error } = useSWR<SalesResponse>(
    "/sales",
    () => api.getSales({ limit: "25" }),
    { refreshInterval: 5_000, revalidateOnFocus: false },
  );

  const sales = data?.sales || [];

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">Activity</h1>
        <p className="mt-2 text-muted">
          Recent marketplace sales and trade activity.
        </p>
      </div>

      {isLoading ? <div className="text-muted">Loading activity...</div> : null}

      {error ? (
        <div className="rounded-2xl border border-danger/40 bg-danger/10 p-4 text-danger">
          Failed to load activity feed.
        </div>
      ) : null}

      <div className="space-y-3">
        {sales.length > 0 ? (
          sales.map((sale, index) => (
            <div
              key={sale.signature || `${sale.mint}-${sale.createdAt}-${index}`}
              className="rounded-2xl border border-border-color bg-surface p-5 flex flex-col gap-2 md:flex-row md:items-center md:justify-between"
            >
              <div>
                <div className="text-white font-medium">
                  {sale.nft?.name || truncateAddress(sale.mint)}
                </div>
                <div className="text-sm text-muted">
                  {truncateAddress(sale.seller)} → {truncateAddress(sale.buyer)}
                </div>
              </div>
              <div className="font-mono text-secondary">
                {lamportsToSol(sale.price).toFixed(2)} SOL
              </div>
            </div>
          ))
        ) : !isLoading ? (
          <div className="text-muted">No recent activity yet.</div>
        ) : null}
      </div>
    </div>
  );
}
