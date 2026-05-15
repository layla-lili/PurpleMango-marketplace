"use client";

import useSWR from "swr";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { api } from "@/lib/api";
import { useStats } from "@/hooks/useStats";

const healthStyles: Record<string, string> = {
  healthy: "text-success border-success/30 bg-success/10",
  stale: "text-warning border-warning/30 bg-warning/10",
  idle: "text-muted border-border-color bg-surface",
  offline: "text-muted border-border-color bg-surface",
};

export default function ActivityPage() {
  const { stats } = useStats();
  const { data: indexerStatus, isLoading } = useSWR(
    "/admin/indexer-status",
    () => api.getIndexerStatus(),
  );

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">Activity</h1>
        <p className="mt-2 text-muted">
          Recent marketplace sales and trade activity, with filtering and a live
          ticker.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4 mb-8">
        <div className="rounded-2xl border border-border-color bg-surface p-5">
          <div className="text-xs uppercase tracking-[0.2em] text-muted mb-2">
            Indexer
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${healthStyles[indexerStatus?.health || "offline"]}`}
            >
              {isLoading ? "Loading" : indexerStatus?.health || "offline"}
            </span>
          </div>
          <p className="mt-3 text-sm text-muted">
            Last updated: {indexerStatus?.last_updated_at || "n/a"}
          </p>
        </div>

        <div className="rounded-2xl border border-border-color bg-surface p-5">
          <div className="text-xs uppercase tracking-[0.2em] text-muted mb-2">
            Last Slot
          </div>
          <div className="font-mono text-2xl text-white">
            {indexerStatus?.last_slot?.toLocaleString() || "0"}
          </div>
        </div>

        <div className="rounded-2xl border border-border-color bg-surface p-5">
          <div className="text-xs uppercase tracking-[0.2em] text-muted mb-2">
            Indexed Events
          </div>
          <div className="font-mono text-2xl text-white">
            {indexerStatus?.total_events?.toLocaleString() || "0"}
          </div>
        </div>

        <div className="rounded-2xl border border-border-color bg-surface p-5">
          <div className="text-xs uppercase tracking-[0.2em] text-muted mb-2">
            Platform Stats
          </div>
          <div className="text-sm text-white">
            <span className="font-medium">{stats?.activeListings ?? 0}</span>{" "}
            active listings
          </div>
          <div className="text-sm text-white mt-1">
            <span className="font-medium">{stats?.totalSales ?? 0}</span> sales
          </div>
        </div>
      </div>

      <ActivityFeed defaultMode="list" />
    </div>
  );
}
