import { StatsBar } from "@/components/home/StatsBar";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { FeaturedNFTs } from "@/components/home/FeaturedNFTs";

export default function Home() {
  return (
    <div className="container mx-auto px-4 py-16">
      {/* Hero Section */}
      <div className="flex flex-col items-center justify-center min-h-[45vh] mb-16">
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

      {/* Featured NFTs */}
      <div className="mb-8">
        <FeaturedNFTs />
      </div>
    </div>
  );
}
