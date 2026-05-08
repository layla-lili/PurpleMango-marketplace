"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { Sale } from "@/types";
import { lamportsToSol, truncateAddress } from "@/lib/utils";
import { isHiddenMint } from "@/lib/hidden-mints";

/**
 * Live activity ticker showing recent NFT sales and transactions
 * Scrolls recent events horizontally
 */
type ActivityFeedProps = {
  defaultMode?: "ticker" | "list";
};

type SalesResponse = {
  sales: Sale[];
  count: number;
};

export function ActivityFeed({ defaultMode = "ticker" }: ActivityFeedProps) {
  const [mode, setMode] = useState<"ticker" | "list">("ticker");
  const [eventType, setEventType] = useState<string>("sold");
  const [period, setPeriod] = useState<string>("24h");
  const [limit, setLimit] = useState(12);
  const [offset, setOffset] = useState(0);

  const { data: salesData, isLoading } = useSWR<SalesResponse>(
    ["/sales", eventType, period, limit, offset],
    () =>
      api.getSales({
        event_type: eventType,
        period,
        limit: String(limit),
        offset: String(offset),
      }),
    {
      refreshInterval: mode === "ticker" ? 5_000 : 0,
      revalidateOnFocus: false,
    },
  );

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  const sales = salesData?.sales || [];
  const visibleSales = sales.filter((sale) => !isHiddenMint(sale.mint));

  const [scrollPosition, setScrollPosition] = useState(0);

  useEffect(() => {
    if (mode !== "ticker") return;
    if (!visibleSales || visibleSales.length === 0) return;

    const timer = setInterval(() => {
      setScrollPosition((prev) => (prev + 1) % (visibleSales.length || 1));
    }, 4_000);

    return () => clearInterval(timer);
  }, [visibleSales, mode]);

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-16 bg-surface rounded-lg border border-border-color" />
      </div>
    );
  }

  if (mode === "ticker") {
    const displayedEvent =
      visibleSales[scrollPosition % Math.max(1, visibleSales.length)];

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
          <div className="flex items-center gap-2 min-w-fit">
            <div className="w-2 h-2 bg-success rounded-full animate-pulse" />
            <span className="text-xs font-medium text-success uppercase tracking-wide">
              Live
            </span>
          </div>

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

          <div className="flex gap-1 min-w-fit">
            {visibleSales
              .slice(0, Math.min(5, visibleSales.length))
              .map((_, idx: number) => (
                <div
                  key={idx}
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    idx === scrollPosition % visibleSales.length
                      ? "bg-primary"
                      : "bg-border-color"
                  }`}
                />
              ))}
          </div>

          <div className="min-w-fit">
            <button
              onClick={() => setMode("list")}
              className="text-sm px-3 py-1 rounded-full border border-border-color hover:bg-surface"
            >
              View all
            </button>
          </div>
        </div>
      </div>
    );
  }

  // List mode
  return (
    <div className="bg-surface border border-border-color rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted">Event</label>
          <select
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setOffset(0);
            }}
            className="bg-background border border-border-color text-white px-3 py-1 rounded-md"
          >
            <option value="sold">Sold</option>
            <option value="listed">Listed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <label className="text-sm text-muted">Period</label>
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setOffset(0);
            }}
            className="bg-background border border-border-color text-white px-3 py-1 rounded-md"
          >
            <option value="24h">24 hours</option>
            <option value="7d">7 days</option>
            <option value="all">All</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setOffset(Math.max(0, offset - limit));
            }}
            disabled={offset === 0}
            className="px-3 py-1 rounded-full border border-border-color disabled:opacity-50"
          >
            Prev
          </button>
          <button
            onClick={() => setOffset(offset + limit)}
            className="px-3 py-1 rounded-full border border-border-color"
          >
            Next
          </button>
          <button
            onClick={() => setMode("ticker")}
            className="ml-2 px-3 py-1 rounded-full border border-border-color"
          >
            Ticker
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {visibleSales.length === 0 ? (
          <div className="text-muted text-center py-6">No events found.</div>
        ) : (
          visibleSales.map((s: Sale) => (
            <div
              key={s.signature || s.id}
              className="flex items-center justify-between p-3 rounded-md border border-border-color bg-background/20"
            >
              <div>
                <div className="text-sm text-white font-medium">
                  {s.nft?.name || s.mint}
                </div>
                <div className="text-xs text-muted">
                  {truncateAddress(s.seller)} → {truncateAddress(s.buyer || "")}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-white">
                  {lamportsToSol(s.price)} SOL
                </div>
                <div className="text-xs text-muted">
                  {new Date(s.createdAt).toLocaleString()}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-border-color bg-background/30 p-4 text-xs text-muted flex flex-wrap gap-3 justify-between">
        <span>{visibleSales.length} visible events</span>
        <span>{salesData?.count ?? visibleSales.length} total matched</span>
        <span>Filtered dummy mints are hidden here and on portfolio.</span>
      </div>
    </div>
  );
}
