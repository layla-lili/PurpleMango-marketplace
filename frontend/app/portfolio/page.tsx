"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import Header from "@/components/Header";
import NFTCard from "@/components/NFTCard";
import AuctionModal from "@/components/AuctionModal";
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
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [auctionModalOpen, setAuctionModalOpen] = useState(false);
  const [selectedNftForAuction, setSelectedNftForAuction] =
    useState<PortfolioNFT | null>(null);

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

  const handleDeleteNFT = async (nft: PortfolioNFT) => {
    // Check if NFT is listed
    if (nft.isListed) {
      setDeleteError(
        "Cannot delete NFT with active listing. Cancel the listing first.",
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${nft.name}" (${nft.mintAddress})?\n\nThis cannot be undone.`,
    );

    if (!confirmed) return;

    setDeleting(nft.mintAddress);
    setDeleteError(null);

    try {
      const response = await fetch(
        `http://localhost:8080/api/nfts/${nft.mintAddress}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete NFT");
      }

      // Remove from state
      setNfts(nfts.filter((n) => n.id !== nft.id));
      alert(`✅ NFT "${nft.name}" deleted successfully`);
    } catch (error: any) {
      setDeleteError(error.message || "Failed to delete NFT");
      console.error("Error deleting NFT:", error);
    } finally {
      setDeleting(null);
    }
  };

  if (!publicKey) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
        <Header />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center py-12 bg-slate-800 rounded-lg shadow border border-amber-600/30">
            <p className="text-gray-300 text-lg mb-4">
              Please connect your wallet to view your portfolio
            </p>
            <Link
              href="/explore"
              className="text-amber-400 hover:text-amber-300 font-semibold"
            >
              Continue exploring →
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-2">
            My Portfolio
          </h1>
          <p className="text-gray-400">View and manage your NFT collection</p>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
            <p className="mt-4 text-gray-400">Loading your portfolio...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && nfts.length === 0 && (
          <div className="text-center py-12 bg-slate-800 rounded-lg shadow border border-amber-600/30">
            <p className="text-gray-300 text-lg mb-4">
              You don't own any NFTs yet
            </p>
            <Link
              href="/explore"
              className="text-amber-400 hover:text-amber-300 font-semibold"
            >
              Explore NFTs →
            </Link>
          </div>
        )}

        {/* Delete Error */}
        {deleteError && (
          <div className="mb-6 bg-red-900/30 border border-red-600/50 text-red-300 px-4 py-3 rounded-lg">
            ❌ {deleteError}
          </div>
        )}

        {/* Portfolio Grid */}
        {!loading && nfts.length > 0 && (
          <>
            <div className="mb-6 flex gap-4">
              <div className="bg-slate-800 rounded-lg shadow p-4 border border-amber-600/30">
                <p className="text-gray-400 text-sm">Total NFTs</p>
                <p className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
                  {nfts.length}
                </p>
              </div>
              <div className="bg-slate-800 rounded-lg shadow p-4 border border-amber-600/30">
                <p className="text-gray-400 text-sm">Listed for Sale</p>
                <p className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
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
                  <div className="absolute top-2 right-2 flex gap-2 flex-wrap justify-end">
                    {nft.isListed && (
                      <div className="bg-green-600 text-white px-3 py-1 rounded-full text-sm font-semibold border border-green-500/50">
                        Listed
                      </div>
                    )}
                    <button
                      onClick={() => {
                        setSelectedNftForAuction(nft);
                        setAuctionModalOpen(true);
                      }}
                      disabled={nft.isListed}
                      title={
                        nft.isListed
                          ? "Cancel listing first to create auction"
                          : "Create Auction"
                      }
                      className="bg-amber-600 hover:bg-amber-700 disabled:bg-slate-600 text-white px-3 py-1 rounded-full text-sm font-semibold transition border border-amber-500/50"
                    >
                      🔨 Auction
                    </button>
                    <button
                      onClick={() => handleDeleteNFT(nft)}
                      disabled={deleting === nft.mintAddress || nft.isListed}
                      title={
                        nft.isListed
                          ? "Cancel listing first to delete"
                          : "Delete NFT"
                      }
                      className="bg-red-600 hover:bg-red-700 disabled:bg-slate-600 text-white px-3 py-1 rounded-full text-sm font-semibold transition border border-red-500/50"
                    >
                      {deleting === nft.mintAddress
                        ? "🗑️ Deleting..."
                        : "🗑️ Delete"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {selectedNftForAuction && (
        <AuctionModal
          isOpen={auctionModalOpen}
          nftId={selectedNftForAuction.id}
          nftMint={selectedNftForAuction.mintAddress}
          nftName={selectedNftForAuction.name || "Unnamed NFT"}
          onClose={() => {
            setAuctionModalOpen(false);
            setSelectedNftForAuction(null);
          }}
          onSuccess={() => {
            fetchPortfolio();
            setSelectedNftForAuction(null);
          }}
        />
      )}
    </div>
  );
}
