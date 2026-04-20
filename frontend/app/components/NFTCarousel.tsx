"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

interface NFT {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  description?: string;
  collection?: string;
}

interface NFTCarouselProps {
  nfts: NFT[];
}

export default function NFTCarousel({ nfts }: NFTCarouselProps) {
  const [current, setCurrent] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(true);

  useEffect(() => {
    if (!isAutoPlay || nfts.length === 0) return;

    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % nfts.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [isAutoPlay, nfts.length]);

  const goToSlide = (index: number) => {
    setCurrent(index);
    setIsAutoPlay(false);
    setTimeout(() => setIsAutoPlay(true), 8000);
  };

  const goToPrevious = () => {
    setCurrent((prev) => (prev - 1 + nfts.length) % nfts.length);
    setIsAutoPlay(false);
  };

  const goToNext = () => {
    setCurrent((prev) => (prev + 1) % nfts.length);
    setIsAutoPlay(false);
  };

  if (nfts.length === 0) return null;

  const currentNFT = nfts[current];

  return (
    <div className="relative w-full h-96 md:h-[500px] bg-gradient-to-br from-amber-50 to-orange-50 rounded-3xl overflow-hidden shadow-2xl">
      {/* Carousel Container */}
      <div className="relative w-full h-full">
        {/* Slides */}
        {nfts.map((nft, index) => (
          <div
            key={nft.id}
            className={`absolute inset-0 transition-all duration-700 ${
              index === current ? "opacity-100 scale-100" : "opacity-0 scale-95"
            }`}
          >
            <div className="flex h-full">
              {/* Image */}
              <div className="w-1/2 relative overflow-hidden">
                {nft.image && (
                  <Image
                    src={nft.image}
                    alt={nft.name || "NFT"}
                    fill
                    className="object-cover hover:scale-110 transition-transform duration-700"
                  />
                )}
              </div>

              {/* Content */}
              <div className="w-1/2 p-8 flex flex-col justify-between bg-white/80 backdrop-blur-sm">
                <div>
                  <div className="inline-block px-3 py-1 bg-amber-200 text-amber-800 rounded-full text-xs font-semibold mb-3">
                    {nft.collection?.toUpperCase() || "FEATURED"}
                  </div>
                  <h3 className="text-3xl font-bold text-amber-900 mb-2">
                    {nft.name || "Untitled NFT"}
                  </h3>
                  <p className="text-amber-700 line-clamp-3">
                    {nft.description || "Discover this unique digital asset"}
                  </p>
                </div>

                <Link
                  href={`/nft/${nft.mintAddress}`}
                  className="w-full bg-gradient-accent text-white py-3 rounded-xl font-semibold hover:shadow-lg active:scale-95 text-center transition-all"
                >
                  View Details →
                </Link>
              </div>
            </div>
          </div>
        ))}

        {/* Navigation Arrows */}
        <button
          onClick={goToPrevious}
          className="absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-white/80 hover:bg-white text-amber-900 p-3 rounded-full shadow-lg active:scale-90"
          aria-label="Previous slide"
        >
          ←
        </button>
        <button
          onClick={goToNext}
          className="absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-white/80 hover:bg-white text-amber-900 p-3 rounded-full shadow-lg active:scale-90"
          aria-label="Next slide"
        >
          →
        </button>
      </div>

      {/* Dots Navigation */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3 z-20">
        {nfts.map((_, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            className={`h-3 rounded-full transition-all ${
              index === current
                ? "w-8 bg-amber-600"
                : "w-3 bg-white/60 hover:bg-white/80"
            }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>

      {/* Indicator Text */}
      <div className="absolute top-6 right-6 bg-white/80 backdrop-blur-sm text-amber-900 px-4 py-2 rounded-full text-sm font-semibold">
        {current + 1} / {nfts.length}
      </div>
    </div>
  );
}
