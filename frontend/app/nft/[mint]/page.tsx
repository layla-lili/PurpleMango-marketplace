"use client";

import React, { use } from "react";
import Image from "next/image";
import { useState } from "react";
import useSWR from "swr";
import { useWallet } from "@solana/wallet-adapter-react";
import { api } from "@/lib/api";
import { lamportsToSol, truncateAddress } from "@/lib/utils";
import { UtilityBadge } from "@/components/nft/UtilityBadge";
import NFTDetailLoading from "./loading";
import { Listing, NFT } from "@/types";
import { BuyModal } from "@/components/market/BuyModal";
import { ListModal } from "@/components/market/ListModal";

interface PageProps {
  params: Promise<{ mint: string }>;
}

export default function NFTDetailPage({ params }: PageProps) {
  // Extract params via React.use() unwrapping for Next.js app router
  const { mint } = use(params);
  const { publicKey } = useWallet();
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showListModal, setShowListModal] = useState(false);

  // Revalidate on focus to catch immediate ownership changes
  const { data: nftData, isLoading: isLoadingNFT } = useSWR<NFT>(
    `/api/nfts/${mint}`,
    () => api.getNFT(mint),
    { revalidateOnFocus: true },
  );

  const { data: listingData } = useSWR<Listing>(`/api/listings/${mint}`, () =>
    api.getListing(mint),
  );

  // We normally would have a getSales(mint) endpoint, mock/extract from /sales
  if (isLoadingNFT) return <NFTDetailLoading />;

  if (!nftData) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <h2 className="text-3xl font-bold text-white mb-4">NFT Not Found</h2>
        <p className="text-muted">
          This item does not exist or has not been indexed yet.
        </p>
        <a
          href="/explore"
          className="inline-block mt-8 text-primary hover:underline"
        >
          &larr; Back to Explore
        </a>
      </div>
    );
  }

  const isOwner = publicKey?.toBase58() === nftData.owner;
  const isListed = !!listingData && listingData.active;
  const displayImage =
    nftData.image ||
    "https://via.placeholder.com/800x800/1A1030/7C3AED?text=Purple%20Mango";
  const imageAlt = nftData.name || "NFT Item";
  const mintedDate = nftData.createdAt
    ? new Date(nftData.createdAt).toLocaleDateString()
    : "Unknown";

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
        {/* Left Column - Image */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl overflow-hidden border border-border-color bg-surface w-full aspect-square relative shadow-[0_0_40px_rgba(124,58,237,0.1)]">
            <Image
              src={displayImage}
              alt={imageAlt}
              fill
              className="object-cover"
            />
          </div>

          <div className="flex gap-3 items-center p-4 rounded-xl bg-surface border border-border-color">
            <UtilityBadge type={nftData.utilityType} />
            <span className="text-sm text-muted">Minted on {mintedDate}</span>
          </div>
        </div>

        {/* Right Column - Info & Actions */}
        <div className="flex flex-col">
          <h1 className="font-heading text-4xl md:text-5xl font-bold text-white mb-2">
            {nftData.name}
          </h1>
          <p className="font-mono text-muted mb-8">{mint}</p>

          <p className="text-lg text-white/80 leading-relaxed mb-8">
            {nftData.description || "No description provided for this item."}
          </p>

          {/* Properties/Stats */}
          <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Creator
              </span>
              <span
                className="font-mono text-white truncate"
                title={nftData.creator}
              >
                {truncateAddress(nftData.creator)}
              </span>
            </div>
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Current Owner
              </span>
              <span
                className="font-mono text-white truncate"
                title={nftData.owner}
              >
                {truncateAddress(nftData.owner)} {isOwner && "(You)"}
              </span>
            </div>
          </div>

          {/* Action Box */}
          <div className="mt-auto p-6 rounded-2xl border border-primary/40 bg-surface/50 backdrop-blur">
            {isListed ? (
              <div className="flex flex-col">
                <span className="text-sm text-muted mb-2">Current Price</span>
                <div className="flex items-baseline gap-2 mb-6">
                  <span className="font-mono text-4xl font-bold text-white">
                    {lamportsToSol(listingData.price)}
                  </span>
                  <span className="text-xl text-primary font-bold">SOL</span>
                </div>

                {isOwner ? (
                  <button className="w-full rounded-full bg-surface border border-border-color px-6 py-4 font-semibold text-white transition-colors hover:bg-white/5">
                    Cancel Listing
                  </button>
                ) : (
                  <button
                    onClick={() => setShowBuyModal(true)}
                    className="w-full rounded-full bg-secondary hover:bg-secondary/90 px-6 py-4 font-bold text-background transition-colors text-lg"
                  >
                    Buy Now
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <span className="text-xl text-muted font-medium mb-4">
                  Not currently for sale
                </span>
                {isOwner && (
                  <button
                    onClick={() => setShowListModal(true)}
                    className="w-full rounded-full bg-primary hover:bg-primary/90 px-6 py-4 font-bold text-white transition-colors"
                  >
                    List for Sale
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {listingData ? (
        <BuyModal
          listing={listingData}
          open={showBuyModal}
          onClose={() => setShowBuyModal(false)}
        />
      ) : null}

      <ListModal
        mint={mint}
        open={showListModal}
        onClose={() => setShowListModal(false)}
      />
    </div>
  );
}
