"use client";

import { FC, ReactNode, useMemo, useState, useEffect } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletAdapter } from "@solana/wallet-adapter-base";
import { SOLANA_RPC_URL } from "@/lib/solana";
import { isWalletUserRejection } from "@/lib/wallet-errors";

export const Providers: FC<{ children: ReactNode }> = ({ children }) => {
  const endpoint = useMemo(() => SOLANA_RPC_URL, []);
  const isFirefox = useMemo(() => {
    if (typeof navigator === "undefined") return false;
    return /firefox/i.test(navigator.userAgent);
  }, []);

  const [wallets, setWallets] = useState<WalletAdapter[]>([]);

  // Dynamically import only the specific adapters we want to keep bundle size down.
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [{ PhantomWalletAdapter }, { SolflareWalletAdapter }] =
        await Promise.all([
          import("@solana/wallet-adapter-phantom"),
          import("@solana/wallet-adapter-solflare"),
        ]);

      if (!mounted) return;

      setWallets([new PhantomWalletAdapter(), new SolflareWalletAdapter()]);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider
        wallets={wallets}
        autoConnect={!isFirefox}
        onError={(error) => {
          // Reject/cancel is an expected user action and should not surface as a panic.
          if (isWalletUserRejection(error)) {
            return;
          }
          console.error("Wallet error:", error);
        }}
      >
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
};
