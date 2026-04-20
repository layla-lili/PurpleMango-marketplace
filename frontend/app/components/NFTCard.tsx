// src/components/NFTCard.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import QuickBuyModal from "./QuickBuyModal";

interface NFTCardProps {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  listing?: {
    id: string;
    price: number;
    isActive: boolean;
    seller?: string;
  };
  onBuySuccess?: () => void;
}

export default function NFTCard({
  id,
  mintAddress,
  name,
  image,
  listing,
  onBuySuccess,
}: NFTCardProps) {
  const { publicKey } = useWallet();
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [isClicked, setIsClicked] = useState(false);

  const handleQuickBuyClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsClicked(true);
    setTimeout(() => setIsClicked(false), 300);
    if (listing?.isActive) {
      setShowBuyModal(true);
    }
  };

  // Check if current user is the seller
  const isOwner =
    publicKey && listing?.seller && publicKey.toString() === listing.seller;

  return (
    <>
      <Link href={`/nft/${mintAddress}`}>
        <div
          className={`bg-white rounded-2xl shadow-lg overflow-hidden card-hover h-full flex flex-col border-2 border-amber-100 ${
            isClicked ? "scale-95" : ""
          }`}
        >
          {/* NFT Image */}
          <div className="relative h-64 bg-gradient-to-br from-amber-100 to-orange-50 flex-shrink-0 overflow-hidden group">
            {image ? (
              <Image
                src={image}
                alt={name || "NFT"}
                fill
                className="object-cover group-hover:scale-110 transition-transform duration-500"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-amber-300">
                <span className="text-4xl">🖼️</span>
              </div>
            )}

            {/* Listing Badge */}
            {listing?.isActive && (
              <div className="absolute top-3 right-3 bg-gradient-accent text-white px-4 py-1 rounded-full text-xs font-bold shadow-lg animate-bounce-soft">
                💰 For Sale
              </div>
            )}
          </div>

          {/* NFT Info */}
          <div className="p-5 flex-1 flex flex-col justify-between bg-gradient-to-b from-white to-amber-50">
            <div>
              <h3 className="font-bold text-lg text-amber-900 mb-1 truncate line-clamp-2">
                {name || "Unnamed NFT"}
              </h3>
              <p className="text-xs text-amber-600 font-mono truncate">
                {mintAddress.slice(0, 6)}...{mintAddress.slice(-6)}
              </p>
            </div>

            {/* Price and Buy Button */}
            {listing?.isActive ? (
              <div className="space-y-3 mt-4 pt-4 border-t-2 border-amber-100">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-semibold text-amber-700">
                    Price
                  </span>
                  <span className="font-bold text-lg gradient-accent bg-clip-text text-transparent">
                    {listing.price} ◎
                  </span>
                </div>

                {isOwner ? (
                  <div className="space-y-2">
                    <div className="text-center bg-blue-100 text-blue-800 py-2 rounded-lg text-xs font-bold">
                      ✅ Your Listing
                    </div>
                    <button
                      disabled
                      className="w-full bg-gray-300 text-gray-600 py-2.5 rounded-lg cursor-not-allowed text-sm font-semibold"
                    >
                      Manage (Coming Soon)
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleQuickBuyClick}
                    className="w-full gradient-accent text-white py-2.5 rounded-lg hover:shadow-lg active:scale-95 transition text-sm font-bold"
                  >
                    🎯 Buy Now
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center mt-4 pt-4 border-t-2 border-amber-100 text-amber-600 text-sm font-semibold">
                Not Listed
              </div>
            )}
          </div>
        </div>
      </Link>

      {showBuyModal && (
        <QuickBuyModal
          isOpen={showBuyModal}
          listingId={listing?.id || ""}
          nftName={name || "NFT"}
          price={listing?.price || 0}
          onClose={() => setShowBuyModal(false)}
          onSuccess={() => {
            setShowBuyModal(false);
            onBuySuccess?.();
          }}
        />
      )}
    </>
  );
}
