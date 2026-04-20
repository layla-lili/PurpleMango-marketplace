"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import NFTCard from "@/components/NFTCard";
import NFTCarousel from "@/components/NFTCarousel";
import Link from "next/link";

interface NFT {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  description?: string;
  owner?: string;
  isTemporary?: boolean;
  collection?: string;
}

interface Listing {
  nftId: string;
  price: number;
  isActive: boolean;
}

export default function Home() {
  const router = useRouter();
  const [featuredNfts, setFeaturedNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeaturedNfts();
  }, []);

  const fetchFeaturedNfts = async () => {
    try {
      const nftsRes = await fetch(
        "http://localhost:8080/api/nfts?page=1&limit=20",
      );

      if (!nftsRes.ok) {
        throw new Error("Failed to fetch NFTs");
      }

      const nftsData = await nftsRes.json();
      const nfts: NFT[] = nftsData?.data?.nfts || [];

      // Get unique NFTs
      const uniqueNfts = Array.from(
        new Map(nfts.map((nft) => [nft.id, nft])).values(),
      );

      setFeaturedNfts(uniqueNfts);
    } catch (error) {
      console.error("Error fetching featured NFTs:", error);
      setFeaturedNfts([]);
    } finally {
      setLoading(false);
    }
  };

  const carouselNfts = featuredNfts.slice(0, 6);
  const gridNfts = featuredNfts.slice(0, 3);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Hero Section */}
        <div className="text-center mb-24 animate-slide-down">
          <div className="inline-block px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-500 text-white rounded-full text-sm font-semibold mb-4">
            🌍 Travel • 🍽️ Kitchen • 🎵 Lifestyle
          </div>
          <h1 className="text-6xl md:text-7xl font-black mb-6 leading-tight">
            <span className="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
              Curated
            </span>{" "}
            <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
              Digital Experiences
            </span>
          </h1>
          <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto">
            Explore NFTs curated for travelers, food enthusiasts, and lifestyle
            collectors. Discover unique digital assets that celebrate culture,
            cuisine, and creativity.
          </p>

          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/explore"
              className="bg-gradient-to-r from-amber-600 to-orange-500 text-white px-8 py-4 rounded-xl font-semibold text-lg shadow-lg hover:shadow-xl active:scale-95 card-hover"
            >
              🔍 Explore Collection
            </Link>
            <Link
              href="/mint"
              className="bg-slate-800 text-amber-300 px-8 py-4 rounded-xl font-semibold text-lg shadow-lg hover:shadow-xl active:scale-95 border-2 border-amber-600 card-hover hover:bg-slate-700"
            >
              ✨ Create NFT
            </Link>
          </div>
        </div>

        {/* Carousel Section */}
        {!loading && carouselNfts.length > 0 && (
          <div
            className="mb-24 animate-scale-in"
            style={{ animationDelay: "0.2s" }}
          >
            <div className="mb-8">
              <h2 className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-2">
                Featured Collection
              </h2>
              <p className="text-gray-400">
                Handpicked NFTs celebrating travel, cuisine, and lifestyle
              </p>
            </div>
            <NFTCarousel nfts={carouselNfts} />
          </div>
        )}

        {/* Grid Section */}
        <div
          className="mb-24 animate-scale-in"
          style={{ animationDelay: "0.3s" }}
        >
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-2">
                Latest Discoveries
              </h2>
              <p className="text-gray-400">
                Fresh additions to our marketplace
              </p>
            </div>
            <Link
              href="/explore"
              className="text-amber-400 hover:text-amber-300 font-semibold text-lg card-hover"
            >
              Explore All →
            </Link>
          </div>

          {loading ? (
            <div className="text-center py-20">
              <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-slate-700 border-t-amber-600"></div>
              <p className="mt-6 text-gray-400 font-semibold">
                Discovering amazing NFTs...
              </p>
            </div>
          ) : gridNfts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridNfts.map((nft, idx) => (
                <div
                  key={nft.id}
                  style={{ animationDelay: `${idx * 0.1}s` }}
                  className="animate-slide-up"
                >
                  <NFTCard
                    id={nft.id}
                    mintAddress={nft.mintAddress}
                    name={nft.name}
                    image={nft.image}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-slate-800 rounded-2xl border-2 border-amber-600 p-16 text-center shadow-lg">
              <p className="text-amber-300 text-lg mb-4 font-semibold">
                No NFTs available yet
              </p>
              <Link
                href="/submit"
                className="inline-block bg-gradient-to-r from-amber-600 to-orange-500 text-white px-6 py-3 rounded-lg font-semibold hover:shadow-lg card-hover"
              >
                Be the first to submit →
              </Link>
            </div>
          )}
        </div>

        {/* Stats Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-24">
          {[
            {
              icon: "🎨",
              number: "21+",
              label: "NFTs Available",
              color: "amber",
            },
            { icon: "🌟", number: "5", label: "Collections", color: "orange" },
            { icon: "🤝", number: "2", label: "Test Wallets", color: "yellow" },
          ].map((stat, idx) => (
            <div
              key={idx}
              style={{ animationDelay: `${idx * 0.15}s` }}
              className="bg-slate-800 rounded-2xl p-8 text-center shadow-lg card-hover border-2 border-amber-600 animate-slide-up"
            >
              <div className="text-5xl mb-3">{stat.icon}</div>
              <div className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-2">
                {stat.number}
              </div>
              <p className="text-gray-400 font-semibold">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* CTA Section */}
        <div className="bg-gradient-to-r from-amber-600 to-orange-500 rounded-3xl p-12 md:p-16 text-center text-white shadow-2xl animate-pulse-glow">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Ready to Explore?
          </h2>
          <p className="text-lg text-white/90 mb-8 max-w-2xl mx-auto">
            Discover unique digital experiences celebrating travel, cuisine, and
            lifestyle. Buy, sell, and collect NFTs on Solana.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/explore"
              className="bg-white text-amber-900 px-8 py-4 rounded-xl font-bold text-lg hover:bg-amber-50 active:scale-95 shadow-lg card-hover"
            >
              Start Exploring
            </Link>
            <Link
              href="/mint"
              className="bg-white/20 text-white px-8 py-4 rounded-xl font-bold text-lg border-2 border-white hover:bg-white/30 active:scale-95 card-hover"
            >
              Create Your NFT
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
