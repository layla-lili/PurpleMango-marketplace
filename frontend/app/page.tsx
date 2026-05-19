"use client";

import { StatsBar } from "@/components/home/StatsBar";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { FeaturedNFTs } from "@/components/home/FeaturedNFTs";
import { useWallet } from "@solana/wallet-adapter-react";
import Link from "next/link";

export default function Home() {
  const { connected, publicKey } = useWallet();
  return (
    <div className="container mx-auto px-4 py-16">
      {/* Hero Section */}
      <div className="relative flex flex-col items-center justify-center min-h-[42vh] md:min-h-[48vh] xl:min-h-[25vh] mb-16">
        <div className="hero-bg rounded-3xl" />
        <h1 className="font-heading text-5xl md:text-7xl font-bold text-center mb-6">
          <span className="text-white">Design it. </span>
          <span className="text-primary">Mint it. </span>
          <span className="text-secondary">Own it forever.</span>
        </h1>
        <p className="text-muted text-lg md:text-xl text-center max-w-2xl mb-12">
          Purple Mango is an AI-powered creator marketplace for phygital merch
          and utility NFTs on Solana.
        </p>

        <div className="flex flex-col sm:flex-row gap-4">
          <a
            href="/explore"
            className="bg-primary hover:bg-primary/90 text-white font-medium px-8 py-3 rounded-full transition-colors text-center"
          >
            Explore Market
          </a>
          <a
            href="/mint"
            className="bg-surface hover:bg-surface/80 border border-border-color text-white font-medium px-8 py-3 rounded-full transition-colors text-center"
          >
            Create Collection
          </a>
        </div>
      </div>

      {/* Stats Bar */}
      <StatsBar />

      {/* Live Activity Ticker */}
      <div className="mb-12">
        <h3 className="font-heading text-xl font-bold text-white mb-4">
          Live Market Activity
        </h3>
        <ActivityFeed />
      </div>

      {/* Trending + Your Stats */}
      <div className="mb-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lg:col-span-2">
          <h3 className="font-heading text-2xl font-bold text-white mb-4">
            Trending
          </h3>
          <FeaturedNFTs />
        </div>

        <div className="lg:col-span-1">
          <h3 className="font-heading text-2xl font-bold text-white mb-4">
            Your Stats
          </h3>
          <div className="rounded-2xl border border-border-color bg-surface p-4 text-sm text-muted">
            {connected && publicKey ? (
              <div className="space-y-3">
                <div>Connected wallet:</div>
                <div className="font-mono text-white">
                  {publicKey.toBase58()}
                </div>
                <Link
                  href={`/portfolio/${publicKey.toBase58()}`}
                  className="inline-block mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white"
                >
                  View Portfolio
                </Link>
              </div>
            ) : (
              <div>Connect your wallet to see your portfolio stats.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
