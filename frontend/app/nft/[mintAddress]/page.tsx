// src/app/nft/[mintAddress]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import {
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import Header from "@/components/Header";
import Image from "next/image";

interface NFTDetail {
  mintAddress: string;
  name?: string;
  image?: string;
  description?: string;
  owner?: string;
  price?: number;
  isListed?: boolean;
  listing?: any;
  transfers?: any[];
  attributes?: any[];
}

export default function NFTDetailPage() {
  const params = useParams();
  const mintAddress = params.mintAddress as string;
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();

  const [nft, setNft] = useState<NFTDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [listingPrice, setListingPrice] = useState("");
  const [listing, setListing] = useState(false);

  useEffect(() => {
    fetchNFTDetails();
  }, [mintAddress]);

  const fetchNFTDetails = async () => {
    try {
      const response = await fetch(
        `http://localhost:8080/api/nfts/${mintAddress}`,
      );

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      // Backend returns { success: true, data: {...NFT} }
      setNft(data.data || data);
    } catch (error) {
      console.error("Error fetching NFT details:", error);
      setNft(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = async () => {
    if (!publicKey || !nft?.listing?.price) {
      alert("Please connect your wallet first");
      return;
    }

    setBuying(true);
    try {
      // Create a simple SOL transfer transaction (simplified for MVP)
      const sellerPubkey = new PublicKey(nft.listing.seller);
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: sellerPubkey,
          lamports: nft.listing.price * LAMPORTS_PER_SOL,
        }),
      );

      const signature = await sendTransaction(transaction, connection);
      await connection.confirmTransaction(signature, "confirmed");

      alert("Purchase successful! 🎉");

      // Update backend
      if (nft.listing?.id) {
        await fetch(
          `http://localhost:8080/api/listings/${nft.listing.id}/buy`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              buyerAddress: publicKey.toString(),
              transactionHash: signature,
            }),
          },
        );
      }

      fetchNFTDetails();
    } catch (error) {
      console.error("Error buying NFT:", error);
      alert("Transaction failed. Please try again.");
    } finally {
      setBuying(false);
    }
  };

  const handleListForSale = async () => {
    if (!publicKey || !listingPrice) {
      alert("Please enter a price");
      return;
    }

    setListing(true);
    try {
      const response = await fetch("http://localhost:8080/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mintAddress,
          seller: publicKey.toString(),
          price: parseFloat(listingPrice),
        }),
      });

      if (response.ok) {
        alert("NFT listed for sale! 🎉");
        setListingPrice("");
        fetchNFTDetails();
      } else {
        alert("Failed to list NFT");
      }
    } catch (error) {
      console.error("Error listing NFT:", error);
      alert("Failed to list NFT. Please try again.");
    } finally {
      setListing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </div>
    );
  }

  if (!nft) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="text-center py-12">
          <p className="text-gray-600">NFT not found</p>
        </div>
      </div>
    );
  }

  const isOwner = publicKey?.toString() === nft.owner;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* NFT Image */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-lg overflow-hidden">
              <div className="relative h-96 bg-gray-200">
                {nft.image ? (
                  <Image
                    src={nft.image}
                    alt={nft.name || "NFT"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400">
                    No Image Available
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* NFT Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Header */}
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">
                {nft.name || "Unnamed NFT"}
              </h1>
              <p className="text-gray-600 font-mono text-sm break-all">
                Mint: {mintAddress}
              </p>
            </div>

            {/* Description */}
            {nft.description && (
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="font-semibold text-lg mb-2">Description</h2>
                <p className="text-gray-700">{nft.description}</p>
              </div>
            )}

            {/* Attributes */}
            {nft.attributes && nft.attributes.length > 0 && (
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="font-semibold text-lg mb-4">Attributes</h2>
                <div className="grid grid-cols-2 gap-4">
                  {nft.attributes.map((attr: any, idx: number) => (
                    <div key={idx} className="border rounded p-3">
                      <p className="text-sm text-gray-600">{attr.trait_type}</p>
                      <p className="font-semibold">{attr.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Owner Info */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="font-semibold text-lg mb-2">Owner</h2>
              <p className="text-gray-700 font-mono text-sm break-all">
                {nft.owner || "Unknown"}
              </p>
              {publicKey && nft.owner && (
                <p className="text-sm text-purple-600 mt-2">
                  {publicKey.toString() === nft.owner
                    ? "✓ You own this NFT"
                    : ""}
                </p>
              )}
            </div>

            {/* Listing & Purchase */}
            {nft.listing && nft.listing.isActive ? (
              <div className="bg-white p-6 rounded-lg shadow border-2 border-green-200">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-600 font-semibold">
                    Current Price
                  </span>
                  <span className="text-4xl font-bold text-green-600">
                    {nft.listing.price} SOL
                  </span>
                </div>

                <button
                  onClick={handleBuy}
                  disabled={buying || !publicKey || isOwner}
                  className="w-full bg-green-600 text-white py-4 rounded-lg font-semibold hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
                >
                  {!publicKey
                    ? "Connect Wallet to Buy"
                    : isOwner
                      ? "You Own This NFT"
                      : buying
                        ? "Processing..."
                        : "Buy Now"}
                </button>
              </div>
            ) : isOwner ? (
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="font-semibold text-lg mb-4">List for Sale</h2>
                <div className="space-y-3">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={listingPrice}
                    onChange={(e) => setListingPrice(e.target.value)}
                    placeholder="Price in SOL"
                    className="w-full border rounded px-4 py-2 focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  />
                  <button
                    onClick={handleListForSale}
                    disabled={listing || !listingPrice}
                    className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:bg-gray-400 transition"
                  >
                    {listing ? "Listing..." : "List for Sale"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-yellow-50 border border-yellow-200 p-6 rounded-lg">
                <p className="text-yellow-800 font-semibold">
                  This NFT is not currently listed for sale
                </p>
              </div>
            )}

            {/* Transfer History */}
            {nft.transfers && nft.transfers.length > 0 && (
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="font-semibold text-lg mb-4">Transfer History</h2>
                <div className="space-y-3">
                  {nft.transfers.map((transfer: any, idx: number) => (
                    <div
                      key={idx}
                      className="border-l-4 border-purple-600 pl-4 py-2"
                    >
                      <p className="text-sm text-gray-600">
                        {new Date(transfer.timestamp).toLocaleDateString()}
                      </p>
                      <p className="text-xs font-mono text-gray-500 break-all">
                        {transfer.fromAddress
                          ? `From: ${transfer.fromAddress.slice(0, 8)}...`
                          : "Minted"}
                      </p>
                      <p className="text-xs font-mono text-gray-500 break-all">
                        To: {transfer.toAddress.slice(0, 8)}...
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
