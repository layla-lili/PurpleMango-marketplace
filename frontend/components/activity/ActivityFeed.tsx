"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { Listing, Sale } from "@/types";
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

type ListingsResponse = {
  listings: Listing[];
  count: number;
  total: number;
};

type EventsResponse = {
  events: Array<{
    id?: number;
    eventName?: string;
    signature: string;
    slot: number;
    data?: Record<string, unknown>;
    createdAt: string;
  }>;
  count: number;
};

export function ActivityFeed({ defaultMode = "ticker" }: ActivityFeedProps) {
  const [mode, setMode] = useState<"ticker" | "list">("ticker");
  const [eventType, setEventType] = useState<string>("listed");
  const [period, setPeriod] = useState<string>("24h");
  const [limit, setLimit] = useState(12);
  const [offset, setOffset] = useState(0);

  const shouldFetchSales = eventType === "sold";
  const shouldFetchListings = eventType === "listed";
  const shouldFetchEvents = eventType === "cancelled";

  const { data: salesData, isLoading: isLoadingSales } = useSWR<SalesResponse>(
    shouldFetchSales ? ["/sales", eventType, period, limit, offset] : null,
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

  const { data: listingsData, isLoading: isLoadingListings } =
    useSWR<ListingsResponse>(
      shouldFetchListings ? ["/listings", eventType, limit, offset] : null,
      () =>
        api.getListings({
          limit: String(limit),
          offset: String(offset),
        }),
      {
        refreshInterval: mode === "ticker" ? 5_000 : 0,
        revalidateOnFocus: false,
      },
    );

  const { data: eventsData, isLoading: isLoadingEvents } =
    useSWR<EventsResponse>(
      shouldFetchEvents ? ["/events", eventType, limit, offset] : null,
      () =>
        api.getEvents({
          event_name: "ListingCancelled",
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
  const listed = listingsData?.listings || [];
  const cancelled = eventsData?.events || [];
  const visibleSales = sales.filter((sale) => !isHiddenMint(sale.mint));
  const visibleListed = listed.filter((listing) => !isHiddenMint(listing.mint));
  const visibleCancelled = cancelled.filter((event) => {
    const mint = String(event.data?.mint || "");
    return mint ? !isHiddenMint(mint) : true;
  });
  const isLoading =
    eventType === "sold"
      ? isLoadingSales
      : eventType === "listed"
        ? isLoadingListings
        : eventType === "cancelled"
          ? isLoadingEvents
          : false;

  const [scrollPosition, setScrollPosition] = useState(0);
  const [mintNames, setMintNames] = useState<Record<string, string>>({});

  const tickerLength =
    eventType === "sold"
      ? visibleSales.length
      : eventType === "listed"
        ? visibleListed.length
        : visibleCancelled.length;

  useEffect(() => {
    if (mode !== "ticker") return;
    if (tickerLength === 0) return;

    const timer = setInterval(() => {
      setScrollPosition((prev) => (prev + 1) % tickerLength);
    }, 4_000);

    return () => clearInterval(timer);
  }, [tickerLength, mode]);

  // Resolve mint names from Mint Registry when available and cache them locally
  useEffect(() => {
    const toResolve: string[] = [];
    const collect = (m: string | undefined) => {
      if (!m) return;
      if (!mintNames[m] && !toResolve.includes(m)) toResolve.push(m);
    };

    if (eventType === "sold") {
      visibleSales.forEach((s) => collect(s.mint));
    } else if (eventType === "listed") {
      visibleListed.forEach((l) => collect(l.mint));
    } else {
      visibleCancelled.forEach((e) => collect(String(e.data?.mint || "")));
    }

    if (!toResolve.length) return;

    let cancelled = false;
    (async () => {
      const updates: Record<string, string> = {};
      for (const mint of toResolve) {
        try {
          const record = (await api.getMintRecord(mint)) as any;
          if (
            record &&
            (record.name || record.MetadataURI || record.metadataUri)
          ) {
            updates[mint] = record.name || record.MintAddress || "" || "";
          }
        } catch {
          // ignore
        }
      }
      if (!cancelled && Object.keys(updates).length) {
        setMintNames((cur) => ({ ...cur, ...updates }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    eventType,
    visibleSales.length,
    visibleListed.length,
    visibleCancelled.length,
  ]);

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-16 bg-surface rounded-lg border border-border-color" />
      </div>
    );
  }

  if (mode === "ticker") {
    const displayedSale =
      visibleSales[scrollPosition % Math.max(1, visibleSales.length)];
    const displayedListing =
      visibleListed[scrollPosition % Math.max(1, visibleListed.length)];
    const displayedCancelled =
      visibleCancelled[scrollPosition % Math.max(1, visibleCancelled.length)];

    if (eventType === "cancelled") {
      if (!displayedCancelled) {
        return (
          <div className="animate-pulse">
            <div className="h-16 bg-surface rounded-lg border border-border-color" />
          </div>
        );
      }

      const mint = String(displayedCancelled.data?.mint || "");
      const seller = String(displayedCancelled.data?.seller || "");

      return (
        <div className="bg-surface border border-border-color rounded-lg p-4 overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 min-w-fit">
              <div className="w-2 h-2 bg-warning rounded-full animate-pulse" />
              <span className="text-xs font-medium text-warning uppercase tracking-wide">
                Cancelled
              </span>
            </div>

            <div className="flex-1 overflow-hidden">
              <div className="truncate text-sm text-white">
                <span className="font-medium">{truncateAddress(seller)}</span>
                <span className="text-muted mx-2">cancelled listing for</span>
                <span className="font-medium">
                  {mintNames[mint] || mint || "NFT"}
                </span>
              </div>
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

    if (eventType === "sold" && !displayedSale) {
      return (
        <div className="animate-pulse">
          <div className="h-16 bg-surface rounded-lg border border-border-color" />
        </div>
      );
    }

    if (eventType === "listed" && !displayedListing) {
      return (
        <div className="animate-pulse">
          <div className="h-16 bg-surface rounded-lg border border-border-color" />
        </div>
      );
    }

    const pagerItems = eventType === "sold" ? visibleSales : visibleListed;
    const pagerCancelledItems = visibleCancelled;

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
              {eventType === "sold" ? (
                <>
                  <span className="font-medium">
                    {truncateAddress(displayedSale!.seller)}
                  </span>
                  <span className="text-muted mx-2">sold</span>
                  <span className="font-medium">
                    {displayedSale!.nft?.name ||
                      mintNames[displayedSale!.mint] ||
                      "NFT"}
                  </span>
                  <span className="text-muted mx-2">for</span>
                  <span className="font-medium text-primary">
                    {lamportsToSol(displayedSale!.price)} SOL
                  </span>
                </>
              ) : (
                <>
                  <span className="font-medium">
                    {truncateAddress(displayedListing!.seller)}
                  </span>
                  <span className="text-muted mx-2">listed</span>
                  <span className="font-medium">
                    {displayedListing!.nft?.name ||
                      mintNames[displayedListing!.mint] ||
                      displayedListing!.mint}
                  </span>
                  <span className="text-muted mx-2">for</span>
                  <span className="font-medium text-primary">
                    {lamportsToSol(displayedListing!.price)} SOL
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex gap-1 min-w-fit">
            {(eventType === "sold"
              ? pagerItems
              : eventType === "listed"
                ? pagerItems
                : pagerCancelledItems
            )
              .slice(
                0,
                Math.min(
                  5,
                  eventType === "sold"
                    ? visibleSales.length
                    : eventType === "listed"
                      ? visibleListed.length
                      : visibleCancelled.length,
                ),
              )
              .map((_, idx: number) => (
                <div
                  key={idx}
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    idx ===
                    scrollPosition %
                      Math.max(
                        1,
                        eventType === "sold"
                          ? visibleSales.length
                          : eventType === "listed"
                            ? visibleListed.length
                            : visibleCancelled.length,
                      )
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
        {eventType === "sold" ? (
          visibleSales.length === 0 ? (
            <div className="text-muted text-center py-6">
              No sold events found yet.
            </div>
          ) : (
            visibleSales.map((s: Sale) => (
              <div
                key={s.signature || s.id}
                className="flex items-center justify-between p-3 rounded-md border border-border-color bg-background/20"
              >
                <div>
                  <div className="text-sm text-white font-medium">
                    {s.nft?.name || mintNames[s.mint] || s.mint}
                  </div>
                  <div className="text-xs text-muted">
                    {truncateAddress(s.seller)} →{" "}
                    {truncateAddress(s.buyer || "")}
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
          )
        ) : eventType === "listed" ? (
          visibleListed.length === 0 ? (
            <div className="text-muted text-center py-6">
              No listed events found yet.
            </div>
          ) : (
            visibleListed.map((listing: Listing) => (
              <div
                key={listing.signature || listing.id}
                className="flex items-center justify-between p-3 rounded-md border border-border-color bg-background/20"
              >
                <div>
                  <div className="text-sm text-white font-medium">
                    {listing.nft?.name ||
                      mintNames[listing.mint] ||
                      listing.mint}
                  </div>
                  <div className="text-xs text-muted">
                    {truncateAddress(listing.seller)} listed for sale
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-white">
                    {lamportsToSol(listing.price)} SOL
                  </div>
                  <div className="text-xs text-muted">
                    {new Date(listing.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          )
        ) : visibleCancelled.length === 0 ? (
          <div className="text-muted text-center py-6">
            No cancelled events found yet.
          </div>
        ) : (
          visibleCancelled.map((event) => {
            const mint = String(event.data?.mint || "");
            const seller = String(event.data?.seller || "");
            return (
              <div
                key={event.signature || `${event.eventName}-${event.slot}`}
                className="flex items-center justify-between p-3 rounded-md border border-border-color bg-background/20"
              >
                <div>
                  <div className="text-sm text-white font-medium">
                    {mint || "Cancelled NFT"}
                  </div>
                  <div className="text-xs text-muted">
                    {truncateAddress(seller)} cancelled listing
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-white">Cancelled</div>
                  <div className="text-xs text-muted">
                    {new Date(event.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-border-color bg-background/30 p-4 text-xs text-muted flex flex-wrap gap-3 justify-between">
        <span>
          {eventType === "sold"
            ? visibleSales.length
            : eventType === "listed"
              ? visibleListed.length
              : visibleCancelled.length}{" "}
          visible events
        </span>
        <span>
          {eventType === "sold"
            ? (salesData?.count ?? visibleSales.length)
            : eventType === "listed"
              ? (listingsData?.count ?? visibleListed.length)
              : (eventsData?.count ?? visibleCancelled.length)}{" "}
          total matched
        </span>
        <span>Filtered dummy mints are hidden here and on portfolio.</span>
      </div>
    </div>
  );
}
