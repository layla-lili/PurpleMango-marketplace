"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";

// Import WalletMultiButton dynamically (client-side only)
const WalletMultiButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then(
      (mod) => mod.WalletMultiButton,
    ),
  { ssr: false },
);

export default function Header() {
  const { publicKey } = useWallet();

  return (
    <header className="bg-gray-900 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo/Brand */}
          <div className="flex items-center">
            <Link
              href="/"
              className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent"
            >
              NFT Marketplace
            </Link>
          </div>

          {/* Navigation */}
          <nav className="hidden md:flex space-x-8">
            <Link href="/explore" className="hover:text-purple-400 transition">
              Explore
            </Link>
            <Link href="/mint" className="hover:text-purple-400 transition">
              Mint
            </Link>
            <Link href="/submit" className="hover:text-purple-400 transition">
              Submit NFT
            </Link>
            {publicKey && (
              <Link
                href="/portfolio"
                className="hover:text-purple-400 transition"
              >
                Portfolio
              </Link>
            )}
          </nav>

          {/* Wallet Connect Button */}
          <div>
            <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700" />
          </div>
        </div>
      </div>
    </header>
  );
}
