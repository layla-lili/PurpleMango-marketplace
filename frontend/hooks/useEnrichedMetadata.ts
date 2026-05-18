import { useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { Listing, Sale, NFT } from "@/types";
import { fetchNFTMetadata } from "@/lib/metadata-cache";

export function useEnrichedListings(listings: Listing[]) {
  const { connection } = useConnection();
  const [enriched, setEnriched] = useState<Map<string, NFT>>(new Map());

  useEffect(() => {
    if (!listings.length || !connection) return;

    let cancelled = false;

    const enrich = async () => {
      const map = new Map<string, NFT>();
      const listingsByMint = new Map(listings.map((l) => [l.mint, l] as const));
      // Fetch metadata in parallel with a limited concurrency to avoid
      // overwhelming the RPC/IPFS endpoints and to speed up overall fetches.
      const CONCURRENCY = 6;
      const mints = Array.from(listingsByMint.keys());

      for (let i = 0; i < mints.length; i += CONCURRENCY) {
        const chunk = mints.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          chunk.map((mint) => fetchNFTMetadata(mint, connection)),
        );

        for (let idx = 0; idx < chunk.length; idx++) {
          const mint = chunk[idx];
          const metadata = results[idx];
          if (metadata && !cancelled) {
            const listing = listingsByMint.get(mint);
            if (!listing) continue;
            map.set(listing.mint, {
              mint: listing.mint,
              name: metadata.name,
              symbol: "NFT",
              description: metadata.description,
              image: metadata.image,
              creator: metadata.creator,
              owner: listing.seller,
              utilityType: listing.nft?.utilityType || "collectible",
              attributes: listing.nft?.attributes || {},
              createdAt: listing.createdAt,
              updatedAt: listing.updatedAt,
            });
          }
        }
      }

      if (!cancelled) {
        setEnriched(map);
      }
    };

    enrich();

    return () => {
      cancelled = true;
    };
  }, [listings, connection]);

  return enriched;
}

export function useEnrichedSales(sales: Sale[]) {
  const { connection } = useConnection();
  const [enriched, setEnriched] = useState<Map<string, NFT>>(new Map());

  useEffect(() => {
    if (!sales.length || !connection) return;

    let cancelled = false;

    const enrich = async () => {
      const map = new Map<string, NFT>();
      const salesByMint = new Map(sales.map((s) => [s.mint, s] as const));
      // Parallelize with limited concurrency
      const CONCURRENCY = 6;
      const mints = Array.from(salesByMint.keys());

      for (let i = 0; i < mints.length; i += CONCURRENCY) {
        const chunk = mints.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          chunk.map((mint) => fetchNFTMetadata(mint, connection)),
        );

        for (let idx = 0; idx < chunk.length; idx++) {
          const mint = chunk[idx];
          const metadata = results[idx];
          if (metadata && !cancelled) {
            const sale = salesByMint.get(mint);
            if (!sale) continue;
            map.set(sale.mint, {
              mint: sale.mint,
              name: metadata.name,
              symbol: "NFT",
              description: metadata.description,
              image: metadata.image,
              creator: metadata.creator,
              owner: sale.buyer,
              utilityType: sale.nft?.utilityType || "collectible",
              attributes: sale.nft?.attributes || {},
              createdAt: sale.createdAt,
              updatedAt: sale.createdAt,
            });
          }
        }
      }

      if (!cancelled) {
        setEnriched(map);
      }
    };

    enrich();

    return () => {
      cancelled = true;
    };
  }, [sales, connection]);

  return enriched;
}
