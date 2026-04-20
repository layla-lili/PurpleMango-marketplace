// src/app/nft/[mintAddress]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import Header from "@/components/Header";
import Image from "next/image";

interface NFTDetail {
  id: string;
  mintAddress: string;
  name?: string;
  image?: string;
  description?: string;
  owner?: string;
  price?: number;
  isListed?: boolean;
  isTemporary?: boolean;
  attributes?: any[];
}

interface Listing {
  id: string;
  seller: string;
  price: number;
  isActive: boolean;
}

export default function NFTDetailPage() {
  const params = useParams();
  const router = useRouter();
  const mintAddress = params.mintAddress as string;
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();

  const [nft, setNft] = useState<NFTDetail | null>(null);
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [listingPrice, setListingPrice] = useState("");
  const [isListing, setIsListing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchNFTDetails();
  }, [mintAddress]);

  const fetchNFTDetails = async () => {
    try {
      setError(null);
      const response = await fetch(
        `http://localhost:8080/api/nfts/${mintAddress}`,
      );

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      const nftData = data.data || data;
      setNft(nftData);

      // Fetch listing info if exists
      if (nftData?.id) {
        const listingsResponse = await fetch(
          `http://localhost:8080/api/listings`,
        );
        const listingsData = await listingsResponse.json();
        const activeListings = listingsData?.data?.listings || [];
        const nftListing = activeListings.find(
          (l: any) => l.nftId === nftData.id && l.isActive,
        );
        if (nftListing) {
          setListing(nftListing);
        }
      }
    } catch (err: any) {
      console.error("Error fetching NFT details:", err);
      setError("Failed to load NFT details");
      setNft(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = async () => {
    if (!publicKey || !signTransaction) {
      setError("Please connect your wallet first");
      return;
    }

    if (!listing) {
      setError("NFT is not listed for sale");
      return;
    }

    setBuying(true);
    setError(null);

    try {
      // Step 1: Request serialized transaction from backend
      const txResponse = await fetch(
        "http://localhost:8080/api/transactions/create-buy-tx",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listingId: listing.id,
            buyerAddress: publicKey.toString(),
          }),
        },
      );

      if (!txResponse.ok) {
        const errData = await txResponse.json();
        throw new Error(errData.message || "Failed to create transaction");
      }

      const txData = await txResponse.json();

      if (!txData.success) {
        throw new Error(txData.message || "Failed to create transaction");
      }

      // Step 2: Deserialize transaction from base64
      const txBuffer = Buffer.from(txData.data.transaction, "base64");
      const transaction = Transaction.from(txBuffer);

      // Step 3: User signs transaction
      const signedTx = await signTransaction(transaction);

      // Step 4: Send signed transaction to blockchain
      const signature = await connection.sendRawTransaction(
        signedTx.serialize(),
      );

      // Step 5: Wait for confirmation
      await connection.confirmTransaction(signature, "confirmed");

      // Step 6: Confirm purchase on backend
      const confirmResponse = await fetch(
        "http://localhost:8080/api/transactions/confirm-purchase",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listingId: listing.id,
            buyerAddress: publicKey.toString(),
            transactionHash: signature,
          }),
        },
      );

      if (!confirmResponse.ok) {
        throw new Error("Failed to confirm purchase on backend");
      }

      setError(null);
      alert("🎉 Purchase successful! NFT transferred to your wallet.");

      // Refresh page
      setTimeout(() => router.refresh(), 1000);
    } catch (err: any) {
      console.error("Buy error:", err);
      setError(err.message || "Failed to complete purchase");
      alert(`Transaction failed: ${err.message}`);
    } finally {
      setBuying(false);
    }
  };

  const handleListForSale = async () => {
    if (!publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    if (!listingPrice || parseFloat(listingPrice) <= 0) {
      setError("Please enter a valid price");
      return;
    }

    setIsListing(true);
    setError(null);

    try {
      const response = await fetch(
        "http://localhost:8080/api/transactions/list-nft",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mintAddress: mintAddress,
            seller: publicKey.toString(),
            price: parseFloat(listingPrice),
          }),
        },
      );

      const data = await response.json();

      if (!data.success) {
        const errorMsg = data.message || data.error || "Failed to list NFT";
        throw new Error(errorMsg);
      }

      setListingPrice("");
      setError(null);
      alert(`✅ NFT listed for ${listingPrice} SOL!`);

      // Refresh page
      setTimeout(() => router.refresh(), 1000);
    } catch (err: any) {
      console.error("List error:", err);
      setError(err.message || "Failed to list NFT");
      alert(`Failed to list NFT: ${err.message}`);
    } finally {
      setIsListing(false);
    }
  };

  const handleCancelListing = async () => {
    if (!listing) return;

    try {
      const response = await fetch(
        "http://localhost:8080/api/transactions/cancel-listing",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listingId: listing.id,
            ownerAddress: publicKey?.toString(),
          }),
        },
      );

      const data = await response.json();

      if (data.success) {
        alert("✅ Listing cancelled!");
        setListing(null);
        router.refresh();
      } else {
        setError(data.message || "Failed to cancel listing");
      }
    } catch (err: any) {
      setError(err.message || "Failed to cancel listing");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
        </div>
      </div>
    );
  }

  if (!nft || error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
        <Header />
        <div className="text-center py-12">
          <p className="text-gray-400 text-lg">{error || "NFT not found"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* NFT Image */}
          <div className="lg:col-span-1">
            <div className="bg-slate-800 rounded-lg shadow-lg overflow-hidden border border-amber-600/30">
              <div className="relative h-96 bg-slate-700">
                {nft.image ? (
                  <Image
                    src={nft.image}
                    alt={nft.name || "NFT"}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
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
              <h1 className="text-4xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-2">
                {nft.name || "Unnamed NFT"}
              </h1>
              <p className="text-gray-400 font-mono text-sm break-all">
                Mint: {mintAddress}
              </p>
            </div>

            {/* Description */}
            {nft.description && (
              <div className="bg-slate-800 p-6 rounded-lg shadow border border-amber-600/30">
                <h2 className="font-semibold text-lg text-gray-200 mb-2">
                  Description
                </h2>
                <p className="text-gray-300">{nft.description}</p>
              </div>
            )}

            {/* Attributes */}
            {nft.attributes && nft.attributes.length > 0 && (
              <div className="bg-slate-800 p-6 rounded-lg shadow border border-amber-600/30">
                <h2 className="font-semibold text-lg text-gray-200 mb-4">
                  Attributes
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  {nft.attributes.map((attr: any, idx: number) => (
                    <div
                      key={idx}
                      className="border border-amber-600/30 rounded p-3 bg-slate-700"
                    >
                      <p className="text-sm text-gray-400">{attr.trait_type}</p>
                      <p className="font-semibold text-gray-200">
                        {attr.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Owner Info */}
            <div className="bg-slate-800 p-6 rounded-lg shadow border border-amber-600/30">
              <h2 className="font-semibold text-lg text-gray-200 mb-2">
                Owner
              </h2>
              <p className="text-gray-300 font-mono text-sm break-all">
                {nft.owner || "Unknown"}
              </p>
              {publicKey && nft.owner && (
                <p className="text-sm text-amber-400 mt-2">
                  {publicKey.toString() === nft.owner
                    ? "✓ You own this NFT"
                    : ""}
                </p>
              )}
            </div>

            {/* Listing & Purchase */}
            {error && (
              <div className="bg-red-900/30 border border-red-600/50 p-4 rounded-lg">
                <p className="text-red-300 font-semibold">⚠️ {error}</p>
              </div>
            )}

            {listing && listing.isActive ? (
              <div className="bg-slate-800 p-6 rounded-lg shadow border-2 border-green-600/50">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-400 font-semibold">
                    Current Price
                  </span>
                  <span className="text-4xl font-bold text-green-400">
                    {listing.price} SOL
                  </span>
                </div>

                <button
                  onClick={handleBuy}
                  disabled={
                    buying || !publicKey || publicKey.toString() === nft?.owner
                  }
                  className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-lg font-semibold disabled:bg-slate-600 disabled:cursor-not-allowed transition border border-green-500/50"
                >
                  {!publicKey
                    ? "Connect Wallet to Buy"
                    : publicKey.toString() === nft?.owner
                      ? "You Own This NFT"
                      : buying
                        ? "Processing Transaction..."
                        : "Buy Now"}
                </button>

                {publicKey?.toString() === nft?.owner && (
                  <button
                    onClick={handleCancelListing}
                    className="w-full mt-3 bg-red-600 hover:bg-red-700 text-white py-2 rounded-lg font-semibold transition border border-red-500/50"
                  >
                    Cancel Listing
                  </button>
                )}
              </div>
            ) : publicKey?.toString() === nft?.owner ? (
              <div className="bg-slate-800 p-6 rounded-lg shadow border border-amber-600/30">
                <h2 className="font-semibold text-lg text-gray-200 mb-4">
                  List for Sale
                </h2>
                <div className="space-y-3">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={listingPrice}
                    onChange={(e) => setListingPrice(e.target.value)}
                    placeholder="Price in SOL"
                    className="w-full bg-slate-700 border border-amber-600/30 rounded px-4 py-2 text-gray-200 focus:ring-2 focus:ring-amber-600 focus:border-transparent placeholder-gray-500"
                  />
                  <button
                    onClick={handleListForSale}
                    disabled={isListing || !listingPrice}
                    className="w-full bg-gradient-to-r from-amber-600 to-orange-500 text-white py-3 rounded-lg font-semibold hover:from-amber-700 hover:to-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {isListing ? "Listing..." : "List for Sale"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-yellow-900/30 border border-yellow-600/50 p-6 rounded-lg">
                <p className="text-yellow-300 font-semibold">
                  This NFT is not currently listed for sale
                </p>
              </div>
            )}

            {/* Transfer History */}
            {/* Coming soon: Display transfer history */}
          </div>
        </div>
      </main>
    </div>
  );
}
