"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useConnection } from "@solana/wallet-adapter-react";
import { useEffect, useState } from "react";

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
  const { connection } = useConnection();
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!publicKey) {
      setBalance(null);
      return;
    }

    let isMounted = true;

    const fetchBalance = async () => {
      setLoading(true);
      try {
        // Add small delay to ensure network switch is complete
        await new Promise((resolve) => setTimeout(resolve, 500));

        const bal = await connection.getBalance(publicKey, "confirmed");
        if (isMounted) {
          setBalance(bal / 1e9); // Convert lamports to SOL
          console.log(`✅ Balance updated: ${(bal / 1e9).toFixed(3)} SOL`);
        }
      } catch (error) {
        console.error("Failed to fetch balance:", error);
        if (isMounted) {
          setBalance(0); // Show 0 instead of null on error
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchBalance();

    // Subscribe to account changes
    const subscription = connection.onAccountChange(publicKey, (account) => {
      if (isMounted) {
        const newBalance = account.lamports / 1e9;
        setBalance(newBalance);
        console.log(`💰 Balance changed: ${newBalance.toFixed(3)} SOL`);
      }
    });

    return () => {
      isMounted = false;
      connection.removeAccountChangeListener(subscription);
    };
  }, [publicKey, connection]);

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

          {/* Wallet Connect Button & Balance */}
          <div className="flex items-center gap-4">
            {publicKey && balance !== null && (
              <div className="text-sm text-gray-300">
                <span className="text-purple-400 font-semibold">
                  {balance.toFixed(3)} SOL
                </span>
              </div>
            )}
            {publicKey && balance === null && loading && (
              <div className="text-sm text-gray-400">Loading...</div>
            )}
            <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700" />
          </div>
        </div>
      </div>
    </header>
  );
}
