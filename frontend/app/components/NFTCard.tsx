// src/components/NFTCard.tsx
'use client';

import Link from 'next/link';
import Image from 'next/image';

interface NFTCardProps {
  mintAddress: string;
  name?: string;
  image?: string;
  price?: number;
}

export default function NFTCard({ mintAddress, name, image, price }: NFTCardProps) {
  return (
    <Link href={`/nft/${mintAddress}`}>
      <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition cursor-pointer">
        {/* NFT Image */}
        <div className="relative h-64 bg-gray-200">
          {image ? (
            <Image
              src={image}
              alt={name || 'NFT'}
              fill
              className="object-cover"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              No Image
            </div>
          )}
        </div>

        {/* NFT Info */}
        <div className="p-4">
          <h3 className="font-semibold text-lg mb-2 truncate">
            {name || 'Unnamed NFT'}
          </h3>
          <p className="text-sm text-gray-500 mb-2 truncate">
            {mintAddress.slice(0, 4)}...{mintAddress.slice(-4)}
          </p>
          {price !== undefined && (
            <div className="flex justify-between items-center mt-3 pt-3 border-t">
              <span className="text-sm text-gray-600">Price</span>
              <span className="font-bold text-purple-600">{price} SOL</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}