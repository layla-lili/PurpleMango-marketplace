import React from "react";
import Link from "next/link";
import { UtilityBadge } from "./UtilityBadge";
import { formatSol } from "@/lib/utils";
import { Listing } from "@/types";

const IPFS_GATEWAY =
  process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs";

const resolveIpfsUri = (uri: string) =>
  uri.startsWith("ipfs://")
    ? `${IPFS_GATEWAY}/${uri.replace("ipfs://", "")}`
    : uri;

interface NFTCardProps {
  listing: Listing;
  onBuy?: (listing: Listing) => void;
}

export function NFTCard({ listing, onBuy }: NFTCardProps) {
  const { nft, price, mint } = listing;

  // Fallback defaults if NFT data hasn't fully hydrated yet
  const name = nft?.name || `Token ${mint.slice(0, 8)}...`;
  const image = nft?.image ? resolveIpfsUri(nft.image) : "/file.svg";
  const utilityType = nft?.utilityType || "collectible";

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-surface border border-border-color transition-all hover:border-primary/50 hover:shadow-[0_0_20px_rgba(124,58,237,0.15)]">
      <Link href={`/nft/${mint}`} className="absolute inset-0 z-10">
        <span className="sr-only">View NFT</span>
      </Link>

      {/* Image */}
      <div className="aspect-square overflow-hidden bg-background relative">
        <img
          src={image}
          alt={name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3">
          <UtilityBadge type={utilityType} />
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col p-4 flex-1">
        <h3 className="font-heading text-lg font-bold text-white truncate">
          {name}
        </h3>
        <p className="text-sm font-mono text-muted mb-4">{mint}</p>

        <div className="mt-auto flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-muted">Price</span>
            <span className="font-medium text-white font-mono">
              {formatSol(price)} SOL
            </span>
          </div>

          <button
            onClick={() => onBuy?.(listing)}
            className="relative z-20 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            Buy
          </button>
        </div>
      </div>
    </div>
  );
}
