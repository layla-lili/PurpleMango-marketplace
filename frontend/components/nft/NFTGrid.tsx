"use client";

import { useEffect, useState, useRef } from "react";
import useSWR from "swr";
import { api } from "@/lib/api";
import { NFTCard } from "@/components/nft/NFTCard";
import { BuyModal } from "@/components/market/BuyModal";
import { Listing } from "@/types";
import { Skeleton } from "@/components/ui/Skeleton";
import { Connection, PublicKey } from "@solana/web3.js";
import { Metadata } from "@metaplex-foundation/mpl-token-metadata";

const TOKEN_METADATA_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s",
);

const IPFS_GATEWAY =
  process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs";

const trimNullChars = (value: string) => value.replace(/\0/g, "").trim();

const resolveIpfsUri = (uri: string) =>
  uri.startsWith("ipfs://")
    ? `${IPFS_GATEWAY}/${uri.replace("ipfs://", "")}`
    : uri;

const isFallbackListing = (listing: Listing) => {
  const name = listing.nft?.name || "";
  const image = listing.nft?.image || "";
  return (
    !name ||
    name.startsWith("NFT ") ||
    image === "/file.svg" ||
    image.includes("via.placeholder.com")
  );
};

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
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [buyOpen, setBuyOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [type, setType] = useState<string>("all");
  const [sort, setSort] = useState<string>("recent");
  const [hydratedListings, setHydratedListings] = useState<Listing[]>([]);
  const lastListingsKeyRef = useRef<string>("");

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
    { revalidateOnMount: true },
  );

  const listings: Listing[] = data?.listings || [];
  const total = data?.total || 0;
  const hasMore = offset + limit < total;

  useEffect(() => {
    let cancelled = false;

    const hydrateListings = async () => {
      // If there are no listings, clear hydrated listings only when necessary
      if (!listings.length) {
        if (hydratedListings.length !== 0) {
          setHydratedListings([]);
        }
        lastListingsKeyRef.current = "";
        return;
      }

      // Avoid re-processing the same listings on every render by computing
      // a stable key from the listings identifiers and skipping when unchanged.
      const newKey = listings.map((l) => l.signature || l.mint || "").join("|");
      // If listings key didn't change, still attempt hydration when there
      // are fallback listings that haven't been hydrated yet. This ensures
      // client-side navigation (cached SWR data) will still try to replace
      // placeholder images without requiring a full page refresh.
      if (newKey === lastListingsKeyRef.current) {
        const needHydration = listings.some(
          (l) =>
            isFallbackListing(l) &&
            !hydratedListings.some(
              (h) => h.mint === l.mint && !isFallbackListing(h),
            ),
        );
        if (!needHydration) return;
      }
      lastListingsKeyRef.current = newKey;

      const rpcUrl =
        process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "http://127.0.0.1:8899";
      const connection = new Connection(rpcUrl, "confirmed");

      const next = await Promise.all(
        listings.map(async (listing) => {
          if (!isFallbackListing(listing)) return listing;

          try {
            const mintKey = new PublicKey(listing.mint);
            const [metadataPda] = PublicKey.findProgramAddressSync(
              [
                new TextEncoder().encode("metadata"),
                TOKEN_METADATA_PROGRAM_ID.toBuffer(),
                mintKey.toBuffer(),
              ],
              TOKEN_METADATA_PROGRAM_ID,
            );

            const metadataAccount = await Metadata.fromAccountAddress(
              connection,
              metadataPda,
            );

            const metadataUri = resolveIpfsUri(
              trimNullChars(metadataAccount.data.uri),
            );
            let metadataJson: Record<string, unknown> = {};

            if (metadataUri) {
              try {
                const response = await fetch(metadataUri);
                if (response.ok) {
                  metadataJson = await response.json();
                }
              } catch {
                // Keep account metadata-only fallback.
              }
            }

            return {
              ...listing,
              nft: {
                mint: listing.mint,
                name:
                  trimNullChars(metadataAccount.data.name) ||
                  listing.nft?.name ||
                  `NFT ${listing.mint.slice(0, 8)}`,
                symbol:
                  trimNullChars(metadataAccount.data.symbol) ||
                  listing.nft?.symbol ||
                  "NFT",
                description:
                  String(
                    metadataJson.description ||
                      metadataJson.name ||
                      listing.nft?.description ||
                      "",
                  ) || "No description provided.",
                image: resolveIpfsUri(
                  String(
                    metadataJson.image ||
                      (
                        metadataJson.properties as {
                          files?: { uri?: string }[];
                        }
                      )?.files?.[0]?.uri ||
                      listing.nft?.image ||
                      "/file.svg",
                  ) || "/file.svg",
                ),
                creator:
                  metadataAccount.updateAuthority?.toBase58() ||
                  listing.nft?.creator ||
                  listing.seller,
                owner: listing.nft?.owner || listing.seller,
                utilityType: listing.nft?.utilityType || "collectible",
                attributes: listing.nft?.attributes || {},
                createdAt:
                  listing.nft?.createdAt ||
                  listing.createdAt ||
                  new Date().toISOString(),
                updatedAt:
                  listing.nft?.updatedAt ||
                  listing.updatedAt ||
                  new Date().toISOString(),
              },
            } satisfies Listing;
          } catch {
            return listing;
          }
        }),
      );

      if (!cancelled) {
        setHydratedListings(next);

        // Preload hydrated images to avoid a visible swap from placeholder
        try {
          for (const l of next) {
            const img = l.nft?.image;
            if (img && typeof img === "string" && img !== "/file.svg") {
              const pre = new Image();
              pre.src = img;
            }
          }
        } catch {
          // ignore preloading errors
        }
      }
    };

    void hydrateListings();

    return () => {
      cancelled = true;
    };
  }, [listings]);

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
        <div className="text-center py-12">
          <div className="text-muted mb-4">No listings found.</div>
          <a
            href="/mint"
            className="inline-block rounded-full bg-primary px-6 py-3 text-white font-medium"
          >
            Mint your first NFT
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {(hydratedListings.length ? hydratedListings : listings).map(
            (listing, index) => (
              <NFTCard
                key={listing.signature || listing.mint || String(index)}
                listing={listing}
                onBuy={(l) => {
                  setSelectedListing(l);
                  setBuyOpen(true);
                }}
              />
            ),
          )}
          {selectedListing && (
            <BuyModal
              listing={selectedListing}
              open={buyOpen}
              onClose={() => {
                setBuyOpen(false);
                setSelectedListing(null);
              }}
            />
          )}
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
