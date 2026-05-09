"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Connection, PublicKey } from "@solana/web3.js";
import { Metadata } from "@metaplex-foundation/mpl-token-metadata";
import { api } from "@/lib/api";
import { Listing } from "@/types";
import { NFTCard } from "@/components/nft/NFTCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { isHiddenMint } from "@/lib/hidden-mints";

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

/**
 * Featured NFTs section showing:
 * - Recently listed (left side)
 * - Highest price (right side)
 */
export function FeaturedNFTs() {
  const [hydratedListings, setHydratedListings] = useState<Listing[]>([]);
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

  const allListings = useMemo(
    () =>
      (data?.listings || []).filter(
        (listing: Listing) => !isHiddenMint(listing.mint),
      ),
    [data?.listings],
  );

  useEffect(() => {
    let cancelled = false;

    const hydrateListings = async () => {
      if (!allListings.length) {
        setHydratedListings([]);
        return;
      }

      const rpcUrl =
        process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "http://127.0.0.1:8899";
      const connection = new Connection(rpcUrl, "confirmed");

      const next = await Promise.all(
        allListings.map(async (listing: Listing) => {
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
                // Keep metadata account fallback if the URI is unreachable.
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
      }
    };

    void hydrateListings();

    return () => {
      cancelled = true;
    };
  }, [allListings]);

  // Separate into recent (sorted by most recent) and highest price
  const sourceListings = hydratedListings.length
    ? hydratedListings
    : allListings;
  const recentListings = sourceListings.slice(0, 6); // Already sorted by recent in API
  const highestPrice = [...sourceListings]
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
