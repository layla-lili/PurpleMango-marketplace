"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { useSWRConfig } from "swr";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { Metadata } from "@metaplex-foundation/mpl-token-metadata";
import { api } from "@/lib/api";
import { Listing, Sale, NFT } from "@/types";
import { formatSol, truncateAddress } from "@/lib/utils";
import { CancelModal } from "@/components/market/CancelModal";
import { isHiddenMint } from "@/lib/hidden-mints";
import {
  useEnrichedListings,
  useEnrichedSales,
} from "@/hooks/useEnrichedMetadata";

type PortfolioResponse = {
  stats?: {
    totalNFTs?: number;
    totalListed?: number;
    totalPurchases?: number;
    totalSales?: number;
  };
  nfts?: NFT[];
  listed?: Listing[];
  active_listings?: Listing[];
  purchases?: Sale[];
  sales?: Sale[];
};

const TOKEN_METADATA_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s",
);

const IPFS_GATEWAY =
  process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs";

const trimNullChars = (value: string) => value.replace(/\0/g, "").trim();

const resolveIpfsUri = (uri: string) =>
  uri.startsWith("ipfs://")
    ? `${IPFS_GATEWAY}/${uri.replace("ipfs://", "")}`
    : uri;

const truncateTx = (tx: string) => `${tx.slice(0, 8)}...${tx.slice(-4)}`;
const isNetworkError = (error: unknown) =>
  error instanceof Error && /Failed to fetch|NetworkError/i.test(error.message);

const toChainNFT = ({
  mint,
  name,
  symbol,
  description,
  image,
  owner,
  creator,
}: {
  mint: string;
  name: string;
  symbol: string;
  description: string;
  image: string;
  owner: string;
  creator: string;
}): NFT => ({
  mint,
  name,
  symbol,
  description,
  image,
  owner,
  creator,
  utilityType: "collectible",
  attributes: {},
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export default function PortfolioPage() {
  const { mutate } = useSWRConfig();
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const wallet = publicKey?.toBase58() || "";
  const [chainOwned, setChainOwned] = useState<NFT[]>([]);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainWarning, setChainWarning] = useState("");
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedListingForCancel, setSelectedListingForCancel] =
    useState<Listing | null>(null);

  const { data, isLoading, error } = useSWR<PortfolioResponse>(
    connected ? ["/portfolio", wallet] : null,
    () => api.getPortfolio(wallet),
    { revalidateOnFocus: false },
  );

  useEffect(() => {
    let cancelled = false;

    const loadChainOwned = async () => {
      if (!connected || !publicKey) {
        setChainOwned([]);
        return;
      }

      setChainLoading(true);

      try {
        const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
          publicKey,
          {
            programId: new PublicKey(
              "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
            ),
          },
        );

        const chainNfts = await Promise.allSettled(
          tokenAccounts.value
            .filter((account) => {
              const tokenAmount = account.account.data.parsed.info.tokenAmount;
              return tokenAmount.amount === "1" && tokenAmount.decimals === 0;
            })
            .map(async (account) => {
              const mint = account.account.data.parsed.info.mint as string;
              const mintKey = new PublicKey(mint);

              try {
                const [metadataPda] = PublicKey.findProgramAddressSync(
                  [
                    new TextEncoder().encode("metadata"),
                    TOKEN_METADATA_PROGRAM_ID.toBuffer(),
                    mintKey.toBuffer(),
                  ],
                  TOKEN_METADATA_PROGRAM_ID,
                );

                const metadataAccount = await Metadata.fromAccountAddress(
                  connection,
                  metadataPda,
                );
                const metadataUri = trimNullChars(metadataAccount.data.uri);

                let metadataJson: any = {};
                if (metadataUri) {
                  try {
                    const response = await fetch(metadataUri, {
                      signal: AbortSignal.timeout(5000),
                    });
                    if (response.ok) {
                      metadataJson = await response.json();
                    }
                  } catch (e) {
                    // Metadata URI fetch failed, use defaults
                    console.warn(
                      `Failed to fetch metadata URI for ${mint}:`,
                      e,
                    );
                  }
                }

                return toChainNFT({
                  mint,
                  name:
                    trimNullChars(metadataAccount.data.name) ||
                    `NFT ${mint.slice(0, 8)}`,
                  symbol: trimNullChars(metadataAccount.data.symbol) || "NFT",
                  description:
                    String(
                      metadataJson?.description || metadataJson?.name || "",
                    ) || "Minted NFT",
                  image: resolveIpfsUri(
                    String(
                      metadataJson?.image ||
                        metadataJson?.properties?.files?.[0]?.uri ||
                        `https://via.placeholder.com/400x400/1A1030/7C3AED?text=${mint.slice(0, 8)}`,
                    ),
                  ),
                  owner: wallet,
                  creator:
                    metadataAccount.updateAuthority?.toBase58() || wallet,
                });
              } catch (e) {
                // If no metadata exists, still show the token as an NFT
                console.warn(`Failed to fetch metadata for ${mint}:`, e);
                return toChainNFT({
                  mint,
                  name: `NFT ${mint.slice(0, 8)}`,
                  symbol: "NFT",
                  description: "Minted NFT without metadata",
                  image: `https://via.placeholder.com/400x400/1A1030/7C3AED?text=${mint.slice(0, 8)}`,
                  owner: wallet,
                  creator: wallet,
                });
              }
            }),
        );

        if (cancelled) return;

        setChainOwned(
          chainNfts
            .filter(
              (result): result is PromiseFulfilledResult<NFT> =>
                result.status === "fulfilled",
            )
            .map((result) => result.value),
        );
      } catch (chainError) {
        if (!cancelled) {
          setChainOwned([]);
          if (isNetworkError(chainError)) {
            setChainWarning(
              "Chain RPC unreachable. Showing backend data only.",
            );
          }
        }
      } finally {
        if (!cancelled) setChainLoading(false);
      }
    };

    loadChainOwned();

    return () => {
      cancelled = true;
    };
  }, [connected, connection, publicKey, wallet]);

  const listed = data?.listed || data?.active_listings || [];
  const purchases = data?.purchases || [];
  const sales = data?.sales || [];
  const owned = useMemo(() => {
    const merged = new Map<string, NFT>();

    (data?.nfts || [])
      .filter((nft) => !isHiddenMint(nft.mint))
      .forEach((nft) => merged.set(nft.mint, nft));
    chainOwned
      .filter((nft) => !isHiddenMint(nft.mint))
      .forEach((nft) => merged.set(nft.mint, nft));

    return Array.from(merged.values());
  }, [chainOwned, data?.nfts]);

  const filteredListed = listed.filter(
    (listing) => !isHiddenMint(listing.mint),
  );
  const filteredPurchases = purchases.filter(
    (sale) => !isHiddenMint(sale.mint),
  );
  const filteredSales = sales.filter((sale) => !isHiddenMint(sale.mint));

  const combinedSales = useMemo(
    () => [...purchases, ...sales],
    [purchases, sales],
  );

  const enrichedListings = useEnrichedListings(listed);
  const enrichedSales = useEnrichedSales(combinedSales);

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
        <p className="text-muted">Failed to load portfolio for {wallet}.</p>
      </div>
    );
  }

  const statCards = [
    { label: "Owned NFTs", value: data?.stats?.totalNFTs ?? owned.length },
    {
      label: "Listed",
      value: data?.stats?.totalListed ?? filteredListed.length,
    },
    {
      label: "Purchases",
      value: data?.stats?.totalPurchases ?? filteredPurchases.length,
    },
    { label: "Sales", value: data?.stats?.totalSales ?? filteredSales.length },
  ];

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">
          Portfolio
        </h1>
        <p className="mt-2 text-muted">Wallet {wallet}.</p>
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
          {chainLoading ? (
            <p className="mb-3 text-sm text-muted">
              Checking chain for fresh mints...
            </p>
          ) : null}
          <div className="space-y-3">
            {owned.length === 0 ? (
              <p className="text-muted">No NFTs indexed for this wallet yet.</p>
            ) : (
              owned.map((nft) => (
                <Link
                  key={nft.mint}
                  href={`/nft/${nft.mint}`}
                  className="block rounded-2xl border border-border-color bg-background/20 p-4 transition-colors hover:border-primary/50 hover:bg-background/30"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-md overflow-hidden ${nft.image && nft.image !== "/file.svg" ? "" : "purple-placeholder"}`}
                    >
                      {nft.image && nft.image !== "/file.svg" ? (
                        <img
                          src={nft.image}
                          alt={nft.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full" />
                      )}
                    </div>
                    <div>
                      <div className="font-medium text-white">{nft.name}</div>
                      <div className="text-sm text-muted">{nft.mint}</div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-border-color bg-surface p-6">
          <h2 className="font-heading text-2xl font-bold text-white mb-4">
            Listed
          </h2>
          <div className="space-y-3">
            {filteredListed.length === 0 ? (
              <p className="text-muted">No active listings.</p>
            ) : (
              filteredListed.map((listing) => (
                <div
                  key={listing.id}
                  className="rounded-2xl border border-border-color bg-background/20 p-4"
                >
                  <Link
                    href={`/nft/${listing.mint}`}
                    className="block transition-colors hover:text-primary mb-3"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {(enrichedListings.get(listing.mint) || listing.nft)
                          ?.image &&
                        (enrichedListings.get(listing.mint) || listing.nft)
                          ?.image !== "/file.svg" ? (
                          <img
                            src={resolveIpfsUri(
                              (
                                enrichedListings.get(listing.mint) ||
                                listing.nft
                              )?.image || "",
                            )}
                            alt={
                              (
                                enrichedListings.get(listing.mint) ||
                                listing.nft
                              )?.name
                            }
                            className="w-10 h-10 rounded-md object-cover flex-shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-md bg-gradient-to-br from-purple-600 to-purple-900 flex-shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate">
                            {(enrichedListings.get(listing.mint) || listing.nft)
                              ?.name || `NFT ${listing.mint.slice(0, 8)}`}
                          </div>
                          <div className="text-xs text-muted font-mono truncate">
                            {listing.mint}
                          </div>
                        </div>
                      </div>
                      <div className="font-mono text-secondary">
                        {formatSol(listing.price)} SOL
                      </div>
                    </div>
                  </Link>
                  <button
                    onClick={() => {
                      setSelectedListingForCancel(listing);
                      setCancelModalOpen(true);
                    }}
                    className="w-full rounded-full px-4 py-2 text-sm font-medium text-red-600 border border-red-600 bg-transparent hover:bg-red-50 transition-colors"
                  >
                    Cancel Listing
                  </button>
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
            {filteredPurchases.length === 0 ? (
              <p className="text-muted">No purchases yet.</p>
            ) : (
              filteredPurchases.map((sale) => (
                <div
                  key={sale.id}
                  className="rounded-2xl border border-border-color bg-background/20 p-4 transition-colors hover:border-primary/50 hover:bg-background/30"
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {(enrichedSales.get(sale.mint) || sale.nft)?.image &&
                      (enrichedSales.get(sale.mint) || sale.nft)?.image !==
                        "/file.svg" ? (
                        <img
                          src={resolveIpfsUri(
                            (enrichedSales.get(sale.mint) || sale.nft)?.image ||
                              "",
                          )}
                          alt={(enrichedSales.get(sale.mint) || sale.nft)?.name}
                          className="w-10 h-10 rounded-md object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-md bg-gradient-to-br from-purple-600 to-purple-900 flex-shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/nft/${sale.mint}`}
                          className="font-medium text-white hover:text-primary truncate block"
                        >
                          {(enrichedSales.get(sale.mint) || sale.nft)?.name ||
                            `NFT ${sale.mint.slice(0, 8)}`}
                        </Link>
                        <div className="flex items-center gap-2 mt-0.5">
                          <a
                            href={`https://solscan.io/tx/${sale.signature}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-mono text-gray-500 hover:text-primary truncate"
                          >
                            {truncateTx(sale.signature)}
                          </a>
                          <span className="text-xs text-muted">
                            from {truncateAddress(sale.seller)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-500/10 text-green-400">
                        Bought
                      </span>
                      <span className="font-mono text-primary whitespace-nowrap">
                        {formatSol(sale.price)} SOL
                      </span>
                    </div>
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
            {filteredSales.length === 0 ? (
              <p className="text-muted">No sales yet.</p>
            ) : (
              filteredSales.map((sale) => (
                <div
                  key={sale.id}
                  className="rounded-2xl border border-border-color bg-background/20 p-4 transition-colors hover:border-primary/50 hover:bg-background/30"
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {(enrichedSales.get(sale.mint) || sale.nft)?.image &&
                      (enrichedSales.get(sale.mint) || sale.nft)?.image !==
                        "/file.svg" ? (
                        <img
                          src={resolveIpfsUri(
                            (enrichedSales.get(sale.mint) || sale.nft)?.image ||
                              "",
                          )}
                          alt={(enrichedSales.get(sale.mint) || sale.nft)?.name}
                          className="w-10 h-10 rounded-md object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-md bg-gradient-to-br from-purple-600 to-purple-900 flex-shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/nft/${sale.mint}`}
                          className="font-medium text-white hover:text-primary truncate block"
                        >
                          {(enrichedSales.get(sale.mint) || sale.nft)?.name ||
                            `NFT ${sale.mint.slice(0, 8)}`}
                        </Link>
                        <div className="flex items-center gap-2 mt-0.5">
                          <a
                            href={`https://solscan.io/tx/${sale.signature}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-mono text-gray-500 hover:text-primary truncate"
                          >
                            {truncateTx(sale.signature)}
                          </a>
                          <span className="text-xs text-muted">
                            to {truncateAddress(sale.buyer)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400">
                        Sold
                      </span>
                      <span className="font-mono text-success whitespace-nowrap">
                        {formatSol(sale.price)} SOL
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {selectedListingForCancel && (
        <CancelModal
          mint={selectedListingForCancel.mint}
          seller={selectedListingForCancel.seller}
          open={cancelModalOpen}
          onClose={() => {
            setCancelModalOpen(false);
            setSelectedListingForCancel(null);
          }}
          onCancel={() => {
            setCancelModalOpen(false);
            setSelectedListingForCancel(null);
            // Revalidate the cached portfolio so the listing disappears immediately.
            mutate(connected ? ["/portfolio", wallet] : null);
          }}
        />
      )}
    </div>
  );
}
