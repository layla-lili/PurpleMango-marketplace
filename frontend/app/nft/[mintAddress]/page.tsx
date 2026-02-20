// src/app/nft/[mintAddress]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js';
import Header from '@/components/Header';
import Image from 'next/image';

interface NFTDetail {
  mintAddress: string;
  name?: string;
  image?: string;
  description?: string;
  owner?: string;
  price?: number;
  isListed?: boolean;
}

export default function NFTDetailPage() {
  const params = useParams();
  const mintAddress = params.mintAddress as string;
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  
  const [nft, setNft] = useState<NFTDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    fetchNFTDetails();
  }, [mintAddress]);

  const fetchNFTDetails = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/nfts/${mintAddress}`);
      const data = await response.json();
      setNft(data);
    } catch (error) {
      console.error('Error fetching NFT details:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = async () => {
    if (!publicKey || !nft?.price || !nft?.owner) {
      alert('Please connect your wallet first');
      return;
    }

    setBuying(true);
    try {
      // Create a simple SOL transfer transaction (simplified for MVP)
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: new PublicKey(nft.owner),
          lamports: nft.price * LAMPORTS_PER_SOL,
        })
      );

      const signature = await sendTransaction(transaction, connection);
      await connection.confirmTransaction(signature, 'confirmed');

      alert('Purchase successful! 🎉');
      
      // Update backend
      await fetch('http://localhost:8080/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mintAddress,
          buyer: publicKey.toString(),
          signature,
        }),
      });

      fetchNFTDetails();
    } catch (error) {
      console.error('Error buying NFT:', error);
      alert('Transaction failed. Please try again.');
    } finally {
      setBuying(false);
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

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* NFT Image */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="relative h-96 lg:h-full bg-gray-200">
              {nft.image ? (
                <Image
                  src={nft.image}
                  alt={nft.name || 'NFT'}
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

          {/* NFT Details */}
          <div className="space-y-6">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">
                {nft.name || 'Unnamed NFT'}
              </h1>
              <p className="text-gray-600">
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

            {/* Owner Info */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="font-semibold text-lg mb-2">Owner</h2>
              <p className="text-gray-700 font-mono text-sm break-all">
                {nft.owner || 'Unknown'}
              </p>
            </div>

            {/* Price & Buy Button */}
            {nft.isListed && nft.price !== undefined && (
              <div className="bg-white p-6 rounded-lg shadow">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-600">Current Price</span>
                  <span className="text-3xl font-bold text-purple-600">
                    {nft.price} SOL
                  </span>
                </div>
                
                <button
                  onClick={handleBuy}
                  disabled={buying || !publicKey}
                  className="w-full bg-purple-600 text-white py-4 rounded-lg font-semibold hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
                >
                  {buying ? 'Processing...' : publicKey ? 'Buy Now' : 'Connect Wallet to Buy'}
                </button>
              </div>
            )}

            {/* Not Listed */}
            {!nft.isListed && (
              <div className="bg-yellow-50 border border-yellow-200 p-6 rounded-lg">
                <p className="text-yellow-800">
                  This NFT is not currently listed for sale
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}