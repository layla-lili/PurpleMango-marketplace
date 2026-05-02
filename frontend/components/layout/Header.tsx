"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectWalletButton } from "@/components/wallet/ConnectWalletButton";

export function Header() {
  const pathname = usePathname();

  const navItems = [
    { name: "Explore", path: "/explore" },
    { name: "Mint", path: "/mint" },
    { name: "Submit", path: "/submit" },
    { name: "Portfolio", path: "/portfolio" },
    { name: "Activity", path: "/activity" },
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
                pathname === item.path ? "text-white" : "text-muted"
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        {/* Wallet Button */}
        <div className="flex items-center space-x-4">
          <ConnectWalletButton className="wallet-button" />
        </div>
      </div>
    </header>
  );
}
