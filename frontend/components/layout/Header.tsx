"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectWalletButton } from "@/components/wallet/ConnectWalletButton";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useEffect, useState } from "react";
import { formatSol } from "@/lib/utils";

type RpcConnectionLike = {
  rpcEndpoint?: string;
  _rpcEndpoint?: string;
};

export function Header() {
  const pathname = usePathname();

  const navItems = [
    { name: "Explore", path: "/explore" },
    { name: "Mint", path: "/mint" },
    { name: "Submit", path: "/submit" },
    { name: "Portfolio", path: "/portfolio" },
    { name: "Activity", path: "/activity" },
    { name: "FAQ", path: "/faq" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border-color bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2">
          <span className="font-heading text-xl font-bold tracking-tight text-white">
            Purple<span className="text-secondary">Mango</span>
          </span>
        </Link>

        {/* Navigation - Centered on desktop */}
        <nav className="hidden md:flex items-center space-x-6">
          {navItems.map((item) => (
            <Link
              key={item.name}
              href={item.path}
              className={`text-sm font-medium transition-colors hover:text-white ${
                pathname === item.path
                  ? "text-white border-b-2 border-amber-400 pb-1"
                  : "text-muted"
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        {/* Wallet Button + RPC indicator */}
        <div className="flex items-center space-x-4">
          <RPCIndicator />
          <ConnectWalletButton className="wallet-button" />
        </div>
      </div>
    </header>
  );
}

function RPCIndicator() {
  const { connection } = useConnection();
  const { publicKey, connected } = useWallet();
  const [balanceLamports, setBalanceLamports] = useState<
    number | bigint | null
  >(null);

  const endpoint = (() => {
    const rpcConnection = connection as RpcConnectionLike;
    return rpcConnection.rpcEndpoint ?? rpcConnection._rpcEndpoint ?? "";
  })();

  const cluster = endpoint.includes("devnet")
    ? "devnet"
    : endpoint.includes("testnet")
      ? "testnet"
      : endpoint.includes("mainnet")
        ? "mainnet"
        : endpoint.includes("127.0.0.1") || endpoint.includes("localhost")
          ? "localnet"
          : "unknown";

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const fetchBalance = async () => {
      try {
        if (!publicKey) {
          if (mounted) setBalanceLamports(null);
          return;
        }
        const lamports = await connection.getBalance(publicKey);
        if (mounted) setBalanceLamports(lamports);
      } catch {
        if (mounted) setBalanceLamports(null);
      }
    };

    if (connected && cluster === "localnet") {
      fetchBalance();
      timer = setInterval(fetchBalance, 30_000);
    }

    return () => {
      mounted = false;
      if (timer) clearInterval(timer);
    };
  }, [connection, publicKey, connected, cluster]);

  return (
    <div className="rounded-full px-3 py-1 text-sm font-mono text-muted bg-surface/80 flex items-center gap-3">
      <span className="text-xs text-muted mr-2">{cluster}</span>
      <span className="text-white truncate">{endpoint}</span>
      {cluster === "localnet" && balanceLamports != null && (
        <span className="ml-2 text-sm font-mono text-white">
          {formatSol(balanceLamports)} SOL
        </span>
      )}
    </div>
  );
}
