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

  const handleQuickBuyClick = (e: React.MouseEvent) => {
    e.preventDefault();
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
        <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition cursor-pointer h-full flex flex-col">
          {/* NFT Image */}
          <div className="relative h-64 bg-gray-200 flex-shrink-0">
            {image ? (
              <Image
                src={image}
                alt={name || "NFT"}
                fill
                className="object-cover"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400">
                No Image
              </div>
            )}

            {/* Listing Badge */}
            {listing?.isActive && (
              <div className="absolute top-2 right-2 bg-green-500 text-white px-3 py-1 rounded-full text-xs font-semibold">
                For Sale
              </div>
            )}
          </div>

          {/* NFT Info */}
          <div className="p-4 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="font-semibold text-lg mb-2 truncate">
                {name || "Unnamed NFT"}
              </h3>
              <p className="text-sm text-gray-500 mb-2 truncate">
                {mintAddress.slice(0, 4)}...{mintAddress.slice(-4)}
              </p>
            </div>

            {/* Price and Buy Button */}
            {listing?.isActive ? (
              <div className="space-y-2 mt-4 pt-4 border-t">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Price</span>
                  <span className="font-bold text-green-600">
                    {listing.price} SOL
                  </span>
                </div>

                {isOwner ? (
                  <div className="space-y-2">
                    <div className="text-center bg-blue-100 text-blue-800 py-2 rounded text-xs font-semibold">
                      ✅ Your Listing
                    </div>
                    <button
                      disabled
                      className="w-full bg-gray-400 text-white py-2 rounded cursor-not-allowed text-sm font-semibold"
                    >
                      Unlist (Coming Soon)
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleQuickBuyClick}
                    className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 transition text-sm font-semibold"
                  >
                    Buy Now
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center mt-4 pt-4 border-t text-gray-500 text-sm">
                Not listed
              </div>
            )}
          </div>
        </div>
      </Link>

      {listing?.isActive && !isOwner && (
        <QuickBuyModal
          isOpen={showBuyModal}
          onClose={() => setShowBuyModal(false)}
          listingId={listing.id}
          nftName={name || "NFT"}
          price={listing.price}
          onSuccess={() => {
            setShowBuyModal(false);
            onBuySuccess?.();
          }}
        />
      )}
    </>
  );
}
