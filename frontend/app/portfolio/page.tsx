"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import Header from "@/components/Header";
import NFTCard from "@/components/NFTCard";
import Link from "next/link";

interface PortfolioNFT {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  isListed?: boolean;
  listing?: {
    id: string;
    price: number;
    isActive: boolean;
  };
}

export default function PortfolioPage() {
  const { publicKey } = useWallet();
  const [nfts, setNfts] = useState<PortfolioNFT[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (publicKey) {
      fetchPortfolio();
    } else {
      setLoading(false);
    }
  }, [publicKey]);

  const fetchPortfolio = async () => {
    if (!publicKey) return;

    try {
      const response = await fetch(
        `http://localhost:8080/api/portfolio/${publicKey.toString()}`,
      );

      if (!response.ok) {
        // If endpoint doesn't exist, fetch all NFTs and filter by owner
        const allNftsRes = await fetch(
          "http://localhost:8080/api/nfts?page=1&limit=100",
        );
        if (allNftsRes.ok) {
          const allNftsData = await allNftsRes.json();
          const allNfts = allNftsData?.data?.nfts || [];
          const ownedNfts = allNfts.filter(
            (nft: any) => nft.owner === publicKey.toString(),
          );

          // Fetch listings to combine with NFTs
          const listingsRes = await fetch("http://localhost:8080/api/listings");
          if (listingsRes.ok) {
            const listingsData = await listingsRes.json();
            const listings = listingsData?.data?.listings || [];
            const listingMap: { [key: string]: any } = {};
            listings.forEach((listing: any) => {
              listingMap[listing.nftId] = listing;
            });

            // Combine NFTs with their listings
            const combined = ownedNfts.map((nft: any) => ({
              ...nft,
              listing: listingMap[nft.id],
              isListed: !!listingMap[nft.id],
            }));
            setNfts(combined);
          } else {
            setNfts(ownedNfts);
          }
        }
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      // Backend returns { success: true, data: { nfts: [...], pages: X } }
      const nfts = data?.data?.nfts || [];

      // Fetch listings to combine with NFTs
      const listingsRes = await fetch("http://localhost:8080/api/listings");
      if (listingsRes.ok) {
        const listingsData = await listingsRes.json();
        const listings = listingsData?.data?.listings || [];
        const listingMap: { [key: string]: any } = {};
        listings.forEach((listing: any) => {
          listingMap[listing.nftId] = listing;
        });

        // Combine NFTs with their listings
        const combined = nfts.map((nft: any) => ({
          ...nft,
          listing: listingMap[nft.id],
          isListed: !!listingMap[nft.id],
        }));
        setNfts(combined);
      } else {
        setNfts(nfts);
      }
    } catch (error) {
      console.error("Error fetching portfolio:", error);
      setNfts([]);
    } finally {
      setLoading(false);
    }
  };

  if (!publicKey) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-600 text-lg mb-4">
              Please connect your wallet to view your portfolio
            </p>
            <Link
              href="/explore"
              className="text-purple-600 hover:text-purple-700 font-semibold"
            >
              Continue exploring →
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            My Portfolio
          </h1>
          <p className="text-gray-600">View and manage your NFT collection</p>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
            <p className="mt-4 text-gray-600">Loading your portfolio...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && nfts.length === 0 && (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-600 text-lg mb-4">
              You don't own any NFTs yet
            </p>
            <Link
              href="/explore"
              className="text-purple-600 hover:text-purple-700 font-semibold"
            >
              Explore NFTs →
            </Link>
          </div>
        )}

        {/* Portfolio Grid */}
        {!loading && nfts.length > 0 && (
          <>
            <div className="mb-6 flex gap-4">
              <div className="bg-white rounded-lg shadow p-4">
                <p className="text-gray-600 text-sm">Total NFTs</p>
                <p className="text-3xl font-bold text-purple-600">
                  {nfts.length}
                </p>
              </div>
              <div className="bg-white rounded-lg shadow p-4">
                <p className="text-gray-600 text-sm">Listed for Sale</p>
                <p className="text-3xl font-bold text-purple-600">
                  {nfts.filter((n) => n.isListed).length}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {nfts.map((nft) => (
                <div key={nft.id} className="relative">
                  <NFTCard
                    id={nft.id}
                    mintAddress={nft.mintAddress}
                    name={nft.name}
                    image={nft.image}
                    listing={nft.listing}
                    onBuySuccess={() => fetchPortfolio()}
                  />
                  {nft.isListed && (
                    <div className="absolute top-2 right-2 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">
                      Listed
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
