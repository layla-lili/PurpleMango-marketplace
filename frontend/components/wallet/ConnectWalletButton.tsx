"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useEffect, useMemo, useState } from "react";
import { isWalletUserRejection } from "@/lib/wallet-errors";

export function ConnectWalletButton({ className }: { className?: string }) {
  const { publicKey, connected, connect, disconnect, select, wallets } =
    useWallet();
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const [selectedWalletName, setSelectedWalletName] = useState<string | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  const fullAddress = publicKey?.toBase58() ?? "";
  const shortKey = useMemo(
    () =>
      fullAddress
        ? `${fullAddress.slice(0, 4)}...${fullAddress.slice(-4)}`
        : "",
    [fullAddress],
  );

  const handleSelectWallet = (walletName: string) => {
    try {
      select(walletName as any);
      setSelectedWalletName(walletName);
      setShowWalletMenu(false);
    } catch (error) {
      console.error("Wallet selection error:", error);
    }
  };

  const handleCopyAddress = async () => {
    if (!fullAddress || !navigator.clipboard) return;

    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.error("Copy address error:", error);
    }
  };

  // Connect after wallet is selected
  useEffect(() => {
    if (selectedWalletName && !connected) {
      connect().catch((err) => {
        if (!isWalletUserRejection(err)) {
          console.error("Connect error:", err);
        }
      });
      setSelectedWalletName(null);
    }
  }, [selectedWalletName, connected, connect]);

  return (
    <div className={className}>
      {connected ? (
        <div className="flex items-center gap-2 rounded-full border border-border-color bg-surface/90 px-2 py-1 shadow-sm backdrop-blur-sm">
          <button
            onClick={handleCopyAddress}
            className="rounded-full bg-background/40 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-background/60"
            title={fullAddress}
            type="button"
          >
            {copied ? "Copied" : shortKey}
          </button>
          <button
            onClick={() => disconnect()}
            className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-background transition-colors hover:bg-secondary/90"
            type="button"
          >
            Disconnect
          </button>
        </div>
      ) : (
        <div className="relative">
          <button
            onClick={() => setShowWalletMenu(!showWalletMenu)}
            className="rounded-full border border-secondary/40 bg-secondary px-4 py-2 text-sm font-semibold text-background shadow-sm transition-all hover:-translate-y-0.5 hover:bg-secondary/90"
            type="button"
          >
            Connect Wallet
          </button>
          {showWalletMenu && wallets.length > 0 && (
            <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-border-color bg-surface shadow-xl">
              {wallets.map((w) => (
                <button
                  key={w.adapter.name}
                  onClick={() => handleSelectWallet(w.adapter.name)}
                  className="block w-full px-4 py-3 text-left text-sm text-white transition-colors hover:bg-background/50"
                  type="button"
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
