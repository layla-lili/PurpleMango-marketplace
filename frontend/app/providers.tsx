"use client";

import { FC, ReactNode, useMemo, useState, useEffect } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletAdapter } from "@solana/wallet-adapter-base";

export const Providers: FC<{ children: ReactNode }> = ({ children }) => {
  // Using local test validator for development as configured
  const endpoint = useMemo(() => "http://127.0.0.1:8899", []);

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
      <WalletProvider wallets={wallets} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
};
