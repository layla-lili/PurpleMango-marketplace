"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useState, useEffect } from "react";

export function ConnectWalletButton({ className }: { className?: string }) {
  const { publicKey, connected, connect, disconnect, select, wallets } =
    useWallet();
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const [selectedWalletName, setSelectedWalletName] = useState<string | null>(
    null,
  );

  const shortKey = publicKey
    ? `${publicKey.toBase58().slice(0, 4)}...${publicKey.toBase58().slice(-4)}`
    : "";

  const handleSelectWallet = (walletName: string) => {
    try {
      select(walletName as any);
      setSelectedWalletName(walletName);
      setShowWalletMenu(false);
    } catch (error) {
      console.error("Wallet selection error:", error);
    }
  };

  // Connect after wallet is selected
  useEffect(() => {
    if (selectedWalletName && !connected) {
      connect().catch((err) => console.error("Connect error:", err));
      setSelectedWalletName(null);
    }
  }, [selectedWalletName, connected, connect]);

  return (
    <div className={className}>
      {connected ? (
        <div className="flex items-center space-x-2">
          <button
            onClick={() => disconnect()}
            className="rounded bg-gray-800 px-3 py-1 text-sm text-white"
          >
            Disconnect
          </button>
          <span className="text-sm text-muted-foreground">{shortKey}</span>
        </div>
      ) : (
        <div className="relative">
          <button
            onClick={() => setShowWalletMenu(!showWalletMenu)}
            className="rounded bg-gradient-to-r from-purple-500 to-pink-500 px-3 py-1 text-sm text-white"
          >
            Connect Wallet
          </button>
          {showWalletMenu && wallets.length > 0 && (
            <div className="absolute right-0 mt-2 w-48 rounded bg-gray-800 shadow-lg">
              {wallets.map((w) => (
                <button
                  key={w.adapter.name}
                  onClick={() => handleSelectWallet(w.adapter.name)}
                  className="block w-full px-4 py-2 text-left text-sm text-white hover:bg-gray-700"
                >
                  {w.adapter.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
