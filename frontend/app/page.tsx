// src/app/page.tsx
'use client';

import Header from '@/components/Header';
import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-purple-800 to-pink-800">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center text-white">
          <h1 className="text-6xl font-bold mb-6">
            Welcome to Solana NFT Marketplace
          </h1>
          <p className="text-xl mb-12 text-purple-200">
            Discover, collect, and trade unique digital assets on Solana
          </p>
          
          <div className="flex justify-center gap-6">
            <Link
              href="/explore"
              className="bg-white text-purple-900 px-8 py-4 rounded-lg font-semibold text-lg hover:bg-gray-100 transition"
            >
              Explore NFTs
            </Link>
            <Link
              href="/submit"
              className="bg-purple-600 text-white px-8 py-4 rounded-lg font-semibold text-lg hover:bg-purple-700 transition border-2 border-white"
            >
              Submit NFT
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}