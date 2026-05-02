"use client";

import useSWR from "swr";
import { useWallet } from "@solana/wallet-adapter-react";
import { api } from "@/lib/api";
import { Listing, Sale, NFT } from "@/types";
import { lamportsToSol, truncateAddress } from "@/lib/utils";

type PortfolioResponse = {
  stats?: {
    totalNFTs?: number;
    totalListed?: number;
    totalPurchases?: number;
    totalSales?: number;
  };
  nfts?: NFT[];
  listed?: Listing[];
  purchases?: Sale[];
  sales?: Sale[];
};

export default function PortfolioPage() {
  const { publicKey, connected } = useWallet();
  const wallet = publicKey?.toBase58() || "";

  const { data, isLoading, error } = useSWR<PortfolioResponse>(
    connected ? ["/portfolio", wallet] : null,
    () => api.getPortfolio(wallet),
    { revalidateOnFocus: false },
  );

  const listed = data?.listed || [];
  const purchases = data?.purchases || [];
  const sales = data?.sales || [];
  const owned = data?.nfts || [];

  if (!connected) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-3xl text-center">
        <h1 className="font-heading text-4xl font-bold text-white mb-4">
          Portfolio
        </h1>
        <p className="text-muted mb-8">
          Connect your wallet to view your NFTs, listings, purchases, and sales.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-16 text-center text-muted">
        Loading portfolio...
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-4xl font-bold text-white mb-4">
          Portfolio
        </h1>
        <p className="text-muted">
          Failed to load portfolio for {truncateAddress(wallet)}.
        </p>
      </div>
    );
  }

  const statCards = [
    { label: "Owned NFTs", value: data?.stats?.totalNFTs ?? owned.length },
    { label: "Listed", value: data?.stats?.totalListed ?? listed.length },
    {
      label: "Purchases",
      value: data?.stats?.totalPurchases ?? purchases.length,
    },
    { label: "Sales", value: data?.stats?.totalSales ?? sales.length },
  ];

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">
          Portfolio
        </h1>
        <p className="mt-2 text-muted">Wallet {truncateAddress(wallet)}.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-10">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border-color bg-surface p-5"
          >
            <div className="text-sm text-muted">{card.label}</div>
            <div className="mt-2 font-heading text-3xl font-bold text-white">
              {card.value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-3xl border border-border-color bg-surface p-6">
          <h2 className="font-heading text-2xl font-bold text-white mb-4">
            My NFTs
          </h2>
          <div className="space-y-3">
            {owned.length === 0 ? (
              <p className="text-muted">No NFTs indexed for this wallet yet.</p>
            ) : (
              owned.map((nft) => (
                <div
                  key={nft.mint}
                  className="rounded-2xl border border-border-color bg-background/20 p-4"
                >
                  <div className="font-medium text-white">{nft.name}</div>
                  <div className="text-sm text-muted">
                    {truncateAddress(nft.mint)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-border-color bg-surface p-6">
          <h2 className="font-heading text-2xl font-bold text-white mb-4">
            Listed
          </h2>
          <div className="space-y-3">
            {listed.length === 0 ? (
              <p className="text-muted">No active listings.</p>
            ) : (
              listed.map((listing) => (
                <div
                  key={listing.id}
                  className="rounded-2xl border border-border-color bg-background/20 p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-medium text-white">
                      {listing.nft?.name || truncateAddress(listing.mint)}
                    </div>
                    <div className="text-sm text-muted">
                      {truncateAddress(listing.mint)}
                    </div>
                  </div>
                  <div className="font-mono text-secondary">
                    {lamportsToSol(listing.price).toFixed(2)} SOL
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-border-color bg-surface p-6">
          <h2 className="font-heading text-2xl font-bold text-white mb-4">
            Purchases
          </h2>
          <div className="space-y-3">
            {purchases.length === 0 ? (
              <p className="text-muted">No purchases yet.</p>
            ) : (
              purchases.map((sale) => (
                <div
                  key={sale.id}
                  className="rounded-2xl border border-border-color bg-background/20 p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-medium text-white">
                      {sale.nft?.name || truncateAddress(sale.mint)}
                    </div>
                    <div className="text-sm text-muted">
                      From {truncateAddress(sale.seller)}
                    </div>
                  </div>
                  <div className="font-mono text-primary">
                    {lamportsToSol(sale.price).toFixed(2)} SOL
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-border-color bg-surface p-6">
          <h2 className="font-heading text-2xl font-bold text-white mb-4">
            Sales
          </h2>
          <div className="space-y-3">
            {sales.length === 0 ? (
              <p className="text-muted">No sales yet.</p>
            ) : (
              sales.map((sale) => (
                <div
                  key={sale.id}
                  className="rounded-2xl border border-border-color bg-background/20 p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-medium text-white">
                      {sale.nft?.name || truncateAddress(sale.mint)}
                    </div>
                    <div className="text-sm text-muted">
                      To {truncateAddress(sale.buyer)}
                    </div>
                  </div>
                  <div className="font-mono text-success">
                    {lamportsToSol(sale.price).toFixed(2)} SOL
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
