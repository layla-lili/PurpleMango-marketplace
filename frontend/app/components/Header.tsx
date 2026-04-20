"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useConnection } from "@solana/wallet-adapter-react";
import { useEffect, useState } from "react";
import BulkMintModal from "./BulkMintModal";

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
  const [bulkMintOpen, setBulkMintOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Expose refresh function globally for other components
  useEffect(() => {
    if (publicKey) {
      (window as any).__refreshWalletBalance = async () => {
        setRefreshing(true);
        console.log("🔄 Starting manual balance refresh...");
        try {
          // Add small delay to ensure on-chain update
          await new Promise((resolve) => setTimeout(resolve, 500));

          const bal = await connection.getBalance(publicKey, "finalized");
          const solBalance = bal / 1e9;
          setBalance(solBalance);
          console.log(
            `✅ Balance refreshed: ${solBalance.toFixed(3)} SOL (finalized)`,
          );

          // Force UI update by triggering a re-render
          (window as any).__lastBalanceUpdate = Date.now();
        } catch (error) {
          console.error("❌ Failed to refresh balance:", error);
        } finally {
          setRefreshing(false);
        }
      };
    }
  }, [publicKey, connection]);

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
        console.log(
          `💰 Balance changed via subscription: ${newBalance.toFixed(3)} SOL`,
        );
      }
    });

    return () => {
      isMounted = false;
      connection.removeAccountChangeListener(subscription);
    };
  }, [publicKey, connection]);

  return (
    <>
      <header className="bg-gradient-to-r from-amber-600 to-orange-500 text-white shadow-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo/Brand */}
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="text-2xl font-bold text-white hover:text-amber-50 transition group flex items-center gap-2"
              >
                🌍 NFT Experiences
              </Link>
            </div>

            {/* Navigation */}
            <nav className="hidden md:flex space-x-6 text-white/90">
              <Link
                href="/explore"
                className="hover:text-white font-medium transition card-hover"
              >
                🔍 Explore
              </Link>
              <Link
                href="/auctions"
                className="hover:text-white font-medium transition card-hover"
              >
                🔨 Auctions
              </Link>
              <Link
                href="/mint"
                className="hover:text-white font-medium transition card-hover"
              >
                ✨ Create
              </Link>
              <Link
                href="/submit"
                className="hover:text-white font-medium transition card-hover"
              >
                📤 Submit
              </Link>
              {publicKey && (
                <Link
                  href="/portfolio"
                  className="hover:text-white font-medium transition card-hover"
                >
                  👛 Portfolio
                </Link>
              )}
            </nav>

            {/* Wallet Connect Button & Balance & Admin */}
            <div className="flex items-center gap-4">
              {publicKey && balance !== null && (
                <div
                  className={`text-sm font-semibold bg-white/20 px-3 py-1 rounded-full transition ${refreshing ? "animate-pulse" : ""}`}
                >
                  <span className="text-white">
                    💰 {balance.toFixed(3)} SOL
                  </span>
                </div>
              )}
              {publicKey && balance === null && loading && (
                <div className="text-sm text-white/70 animate-pulse">
                  Loading...
                </div>
              )}

              {/* Bulk Mint Button (Admin) */}
              <button
                onClick={() => setBulkMintOpen(true)}
                className="hidden md:flex text-sm px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 text-white font-medium transition"
                title="Bulk mint seeded NFTs"
              >
                ⚙️ Bulk Mint
              </button>

              <WalletMultiButton className="!bg-white !text-amber-600 hover:!bg-amber-50 !font-bold" />
            </div>
          </div>
        </div>
      </header>

      <BulkMintModal
        isOpen={bulkMintOpen}
        onClose={() => setBulkMintOpen(false)}
      />
    </>
  );
}
