"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import NFTCard from "@/components/NFTCard";
import Link from "next/link";

interface NFT {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  description?: string;
  owner?: string;
  isTemporary?: boolean;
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

      // Get unique NFTs and limit to 3
      const uniqueNfts = Array.from(
        new Map(nfts.map((nft) => [nft.id, nft])).values(),
      ).slice(0, 3);

      setFeaturedNfts(uniqueNfts);
    } catch (error) {
      console.error("Error fetching featured NFTs:", error);
      setFeaturedNfts([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        {/* Hero Section */}
        <div className="text-center mb-20">
          <h1 className="text-6xl md:text-7xl font-black text-white mb-4 leading-tight">
            NFT{" "}
            <span className="bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent">
              Marketplace
            </span>
          </h1>
          <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto">
            Discover, collect, and trade unique digital assets on Solana. Buy
            and sell NFTs with confidence.
          </p>

          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/explore"
              className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-4 rounded-lg font-semibold text-lg transition transform hover:scale-105"
            >
              Browse NFTs
            </Link>
            <Link
              href="/mint"
              className="bg-white/20 hover:bg-white/30 text-white px-8 py-4 rounded-lg font-semibold text-lg transition border border-white/30"
            >
              Create NFT
            </Link>
          </div>
        </div>

        {/* Featured/Available Section */}
        <div className="mb-20">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-4xl font-bold text-white mb-2">
                Featured NFTs
              </h2>
              <p className="text-gray-400">
                Discover amazing digital assets available now
              </p>
            </div>
            <Link
              href="/explore"
              className="text-purple-400 hover:text-purple-300 font-semibold text-lg"
            >
              View All →
            </Link>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
              <p className="mt-4 text-gray-400">Loading featured NFTs...</p>
            </div>
          ) : featuredNfts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredNfts.map((nft) => (
                <NFTCard
                  key={nft.id}
                  id={nft.id}
                  mintAddress={nft.mintAddress}
                  name={nft.name}
                  image={nft.image}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white/5 border border-white/10 rounded-lg p-12 text-center">
              <p className="text-gray-300 text-lg mb-4">
                No NFTs available yet
              </p>
              <Link
                href="/submit"
                className="text-purple-400 hover:text-purple-300 font-semibold"
              >
                Be the first to submit an NFT →
              </Link>
            </div>
          )}
        </div>

        {/* Stats Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20 bg-white/5 rounded-xl p-8 border border-white/10">
          <div className="text-center">
            <div className="text-4xl font-bold text-purple-400 mb-2">100+</div>
            <p className="text-gray-400 font-semibold">NFTs Available</p>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-purple-400 mb-2">
              Instant
            </div>
            <p className="text-gray-400 font-semibold">Transactions</p>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-purple-400 mb-2">
              Low Fees
            </div>
            <p className="text-gray-400 font-semibold">On Solana</p>
          </div>
        </div>

        {/* Features Section */}
        <div className="mb-20">
          <h2 className="text-4xl font-bold text-center text-white mb-12">
            Why Choose Our Marketplace?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white/5 border border-white/10 rounded-lg p-8 hover:border-purple-500/50 transition">
              <div className="text-4xl mb-4">🔐</div>
              <h3 className="text-xl font-bold text-white mb-3">Secure</h3>
              <p className="text-gray-400">
                Built on Solana blockchain for secure and transparent
                transactions
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-8 hover:border-purple-500/50 transition">
              <div className="text-4xl mb-4">⚡</div>
              <h3 className="text-xl font-bold text-white mb-3">Fast</h3>
              <p className="text-gray-400">
                Rapid finality with minimal fees on the Solana network
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-lg p-8 hover:border-purple-500/50 transition">
              <div className="text-4xl mb-4">🎨</div>
              <h3 className="text-xl font-bold text-white mb-3">Create</h3>
              <p className="text-gray-400">
                Easily mint and list your own NFTs on our platform
              </p>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 rounded-2xl shadow-2xl p-12 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to get started?
          </h2>
          <p className="text-white/90 mb-8 max-w-2xl mx-auto">
            Connect your wallet, explore amazing NFTs, and start trading today
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/explore"
              className="bg-white text-purple-600 px-8 py-3 rounded-lg font-semibold hover:bg-gray-100 transition"
            >
              Explore Now
            </Link>
            <Link
              href="/mint"
              className="border-2 border-white text-white px-8 py-3 rounded-lg font-semibold hover:bg-white/10 transition"
            >
              Create NFT
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
