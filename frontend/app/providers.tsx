"use client";

import { FC, ReactNode, useMemo, useState, useEffect } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletAdapter } from "@solana/wallet-adapter-base";
import { SOLANA_RPC_URL } from "@/lib/solana";

export const Providers: FC<{ children: ReactNode }> = ({ children }) => {
  const endpoint = useMemo(() => SOLANA_RPC_URL, []);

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
