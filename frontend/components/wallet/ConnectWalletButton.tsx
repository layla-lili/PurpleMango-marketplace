"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useMemo, useState } from "react";
import { isWalletUserRejection } from "@/lib/wallet-errors";

export function ConnectWalletButton({ className }: { className?: string }) {
  const { publicKey, connected, connect, disconnect, select, wallets } =
    useWallet();
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const fullAddress = publicKey?.toBase58() ?? "";
  const shortKey = useMemo(
    () =>
      fullAddress
        ? `${fullAddress.slice(0, 4)}...${fullAddress.slice(-4)}`
        : "",
    [fullAddress],
  );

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

  const handleSelectWallet = async (walletName: string) => {
    try {
      setConnecting(true);
      select(walletName as any);
      setShowWalletMenu(false);

      // Give the wallet adapter time to initialize
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Trigger connection
      await connect().catch((err) => {
        if (!isWalletUserRejection(err)) {
          console.error("Connect error:", err);
        }
        setConnecting(false);
      });
    } catch (error) {
      console.error("Wallet selection error:", error);
      setConnecting(false);
    }
  };

  // Get available wallets, filtering by name to avoid duplicates
  const availableWallets = useMemo(() => {
    const seen = new Set<string>();
    return wallets.filter((w) => {
      const name = w.adapter.name.toLowerCase();
      if (seen.has(name)) return false;
      // Only show Phantom and Solflare
      if (!name.includes("phantom") && !name.includes("solflare")) return false;
      seen.add(name);
      return true;
    });
  }, [wallets]);

  return (
    <div className={className}>
      {connected ? (
        <div className="flex items-center gap-0 rounded-full bg-primary px-4 py-2">
          <button
            onClick={handleCopyAddress}
            className="text-sm font-semibold text-white transition-colors hover:text-white/80"
            title={fullAddress}
            type="button"
          >
            {copied ? "Copied" : shortKey}
          </button>
          <div className="mx-2 h-4 w-px bg-white/20" />
          <button
            onClick={() => disconnect()}
            className="text-sm font-semibold text-amber-400 transition-colors hover:text-amber-300"
            type="button"
          >
            Disconnect
          </button>
        </div>
      ) : (
        <div className="relative">
          <button
            onClick={() => setShowWalletMenu(!showWalletMenu)}
            disabled={connecting}
            className="rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-gray-900 transition-colors hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed"
            type="button"
          >
            {connecting ? "Connecting..." : "Connect Wallet"}
          </button>
          {showWalletMenu && availableWallets.length > 0 && (
            <div
              className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-purple-900 shadow-xl z-50"
              style={{ backgroundColor: "#1A1030" }}
            >
              {availableWallets.map((w) => (
                <button
                  key={w.adapter.name}
                  onClick={() => handleSelectWallet(w.adapter.name)}
                  disabled={connecting}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-purple-900/10 disabled:opacity-50 disabled:cursor-not-allowed"
                  type="button"
                >
                  {w.adapter.icon && typeof w.adapter.icon === "string" ? (
                    <img
                      src={w.adapter.icon}
                      alt={w.adapter.name}
                      className="h-8 w-8 rounded-md flex-shrink-0"
                      onError={(e) => {
                        // Hide broken images
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : null}
                  <span className="text-sm font-medium text-white">
                    {w.adapter.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
