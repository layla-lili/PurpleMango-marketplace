"use client";

import React, { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Connection, PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useSWRConfig } from "swr";
import { api } from "@/lib/api";
import { formatSol, truncateAddress } from "@/lib/utils";
import { UtilityBadge } from "@/components/nft/UtilityBadge";
import NFTDetailLoading from "./loading";
import { Listing, NFT, Sale } from "@/types";
import { BuyModal } from "@/components/market/BuyModal";
import { ListModal } from "@/components/market/ListModal";
import { CancelModal } from "@/components/market/CancelModal";
import { Metadata } from "@metaplex-foundation/mpl-token-metadata";

interface PageProps {
  params: Promise<{ mint: string }>;
}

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

const isNetworkError = (error: unknown) =>
  error instanceof Error && /Failed to fetch|NetworkError/i.test(error.message);

const needsChainHydration = (nft: NFT | null) => {
  if (!nft) return true;
  if (!nft.name || nft.name.startsWith("NFT ")) return true;
  if (
    !nft.description ||
    nft.description === "No description provided for this item."
  ) {
    return true;
  }
  if (
    !nft.image ||
    nft.image === "/file.svg" ||
    nft.image.includes("via.placeholder.com")
  ) {
    return true;
  }
  return false;
};

const toNFT = ({
  mint,
  name,
  symbol,
  description,
  image,
  creator,
  owner,
  attributes,
  royaltyBasisPoints,
}: {
  mint: string;
  name: string;
  symbol: string;
  description: string;
  image: string;
  creator: string;
  owner: string;
  attributes?: Record<string, string | number>;
  royaltyBasisPoints?: number;
}): NFT => ({
  mint,
  name,
  symbol,
  description,
  image,
  creator,
  owner,
  utilityType: "collectible",
  attributes: attributes || {},
  royaltyBasisPoints,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

const formatRoyalty = (royaltyBasisPoints?: number) => {
  if (royaltyBasisPoints == null) return "Unknown";
  return `${(royaltyBasisPoints / 100).toFixed(2)}%`;
};

const formatAttributeValue = (value: string | number) =>
  typeof value === "number" ? value.toString() : value;

export default function NFTDetailPage({ params }: PageProps) {
  // Extract params via React.use() unwrapping for Next.js app router
  const { mint } = use(params);
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const [backendNft, setBackendNft] = useState<NFT | null>(null);
  const [chainNft, setChainNft] = useState<NFT | null>(null);
  const [listingData, setListingData] = useState<Listing | null>(null);
  const [salesData, setSalesData] = useState<Sale[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showListModal, setShowListModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const scheduleExploreRedirect = () => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = setTimeout(() => {
      router.replace("/explore");
      transitionTimerRef.current = null;
    }, 1500);
  };

  const scheduleDetailRefresh = () => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = setTimeout(() => {
      router.refresh();
      transitionTimerRef.current = null;
    }, 1500);
  };

  useEffect(() => {
    let cancelled = false;

    const loadNFT = async () => {
      setIsLoading(true);
      setErrorMessage("");
      setBackendNft(null);
      setChainNft(null);
      setListingData(null);

      try {
        const [nftResponse, listingResponse] = await Promise.allSettled([
          api.getNFT(mint, true),
          api.getListing(mint, true),
        ]);

        if (cancelled) return;

        if (nftResponse.status === "fulfilled" && nftResponse.value) {
          const nftPayload = nftResponse.value;
          setSalesData(Array.isArray(nftPayload.sales) ? nftPayload.sales : []);
          const fallbackListing =
            listingResponse.status === "fulfilled" && listingResponse.value
              ? listingResponse.value
              : null;
          const backendCandidate = nftPayload.listing?.nft ?? null;
          setBackendNft(backendCandidate);
          setListingData(nftPayload.listing ?? fallbackListing);

          if (!needsChainHydration(backendCandidate)) {
            setIsLoading(false);
            return;
          }
        }

        setListingData(
          listingResponse.status === "fulfilled" && listingResponse.value
            ? listingResponse.value
            : null,
        );

        try {
          const mintKey = new PublicKey(mint);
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

          const metadataUri = resolveIpfsUri(
            trimNullChars(metadataAccount.data.uri),
          );
          const metadataJson = await fetch(metadataUri).then((res) =>
            res.json(),
          );

          const largestAccounts =
            await connection.getTokenLargestAccounts(mintKey);
          const tokenAccountAddress = largestAccounts.value[0]?.address;

          let owner = metadataAccount.updateAuthority.toBase58();
          if (tokenAccountAddress) {
            const tokenAccountInfo =
              await connection.getParsedAccountInfo(tokenAccountAddress);
            const parsedData = tokenAccountInfo.value?.data;
            if (parsedData && "parsed" in parsedData) {
              owner = String((parsedData.parsed as any)?.info?.owner || owner);
            }
          }

          // Normalize attributes: support both array of {trait_type, value} and object map
          let attributesObj: Record<string, string | number> = {};
          const rawAttrs = metadataJson?.attributes;
          if (Array.isArray(rawAttrs)) {
            for (const a of rawAttrs) {
              const traitType = a?.trait_type ?? a?.traitType ?? a?.trait;
              const val =
                a?.value ?? (a && typeof a === "object" ? a : undefined);
              if (traitType) {
                if (typeof val === "object") {
                  try {
                    attributesObj[String(traitType)] = JSON.stringify(val);
                  } catch (e) {
                    attributesObj[String(traitType)] = String(val);
                  }
                } else if (val !== undefined) {
                  attributesObj[String(traitType)] = val as string | number;
                }
              }
            }
          } else if (rawAttrs && typeof rawAttrs === "object") {
            attributesObj = rawAttrs as Record<string, string | number>;
          }

          const hydrated = toNFT({
            mint,
            name: trimNullChars(metadataAccount.data.name) || mint,
            symbol: trimNullChars(metadataAccount.data.symbol) || "",
            description:
              String(metadataJson?.description || metadataJson?.name || "") ||
              "",
            image: resolveIpfsUri(
              String(
                metadataJson?.image ||
                  metadataJson?.properties?.files?.[0]?.uri ||
                  "",
              ),
            ),
            creator: metadataAccount.updateAuthority.toBase58() || owner,
            owner,
            attributes: attributesObj || {},
            royaltyBasisPoints: metadataAccount.data.sellerFeeBasisPoints,
          });

          setChainNft(hydrated);
          if (needsChainHydration(backendNft)) {
            setBackendNft(hydrated);
          }
        } catch (chainError) {
          if (!cancelled && !backendNft) {
            setErrorMessage(
              isNetworkError(chainError)
                ? "Unable to reach chain. Showing backend data if available."
                : "NFT not found on backend or chain.",
            );
          }
        } finally {
          if (!cancelled) {
            setIsLoading(false);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage("NFT not found on backend or chain.");
          setIsLoading(false);
        }
      }
    };

    loadNFT();

    return () => {
      cancelled = true;
    };
  }, [mint]);

  const nftData =
    needsChainHydration(backendNft) && chainNft
      ? chainNft
      : (backendNft ?? chainNft);

  // We normally would have a getSales(mint) endpoint, mock/extract from /sales
  if (isLoading) return <NFTDetailLoading />;

  if (!nftData) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <h2 className="text-3xl font-bold text-white mb-4">NFT Not Found</h2>
        <p className="text-muted">
          {errorMessage ||
            "This item does not exist or has not been indexed yet."}
        </p>
        <a
          href="/explore"
          className="inline-block mt-8 text-primary hover:underline"
        >
          &larr; Back to Explore
        </a>
      </div>
    );
  }

  const isOwner = publicKey?.toBase58() === nftData.owner;
  const isListed = !!listingData && listingData.active;
  const displayImage = nftData.image || "/file.svg";
  const imageAlt = nftData.name || "NFT Item";
  const mintedDate = nftData.createdAt
    ? new Date(nftData.createdAt).toLocaleDateString()
    : "Unknown";

  const rawSource =
    (nftData as any)?.source ||
    (nftData.attributes || {}).source ||
    (listingData as any)?.provider ||
    "";
  const sourceLabel =
    rawSource === "fallback"
      ? "AI Generated"
      : rawSource === "image-service"
        ? "Pollinations AI"
        : rawSource === "huggingface"
          ? "Hugging Face FLUX"
          : rawSource || "Unknown";

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
        {/* Left Column - Image */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl overflow-hidden border border-border-color bg-surface w-full aspect-square relative shadow-[0_0_40px_rgba(124,58,237,0.1)]">
            <img
              src={displayImage}
              alt={imageAlt}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex gap-3 items-center p-4 rounded-xl bg-surface border border-border-color">
            <UtilityBadge type={nftData.utilityType} />
            {chainNft && !backendNft ? (
              <span className="rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1 text-xs font-medium text-secondary">
                Loaded from chain
              </span>
            ) : null}
            <span className="text-sm text-muted">Minted on {mintedDate}</span>
          </div>
        </div>

        {/* Right Column - Info & Actions */}
        <div className="flex flex-col">
          <h1 className="font-heading text-4xl md:text-5xl font-bold text-white mb-2">
            {nftData.name}
          </h1>
          <p className="font-mono text-muted mb-8">{mint}</p>

          <p className="text-lg text-white/80 leading-relaxed mb-8">
            {nftData.description || "No description provided for this item."}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Royalty
              </span>
              <span className="font-mono text-white">
                {formatRoyalty(nftData.royaltyBasisPoints)}
              </span>
            </div>
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Utility
              </span>
              <span className="font-mono text-white capitalize">
                {nftData.utilityType}
              </span>
            </div>
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Mint Status
              </span>
              <span className="font-mono text-white">
                {isListed ? "Listed" : "Unlisted"}
              </span>
            </div>
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Source
              </span>
              <span className="font-mono text-white">{sourceLabel}</span>
            </div>
          </div>

          {/* Properties/Stats */}
          <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Creator
              </span>
              <span
                className="font-mono text-white truncate"
                title={nftData.creator}
              >
                {nftData.creator}
              </span>
            </div>
            <div className="bg-surface border border-border-color p-4 rounded-xl flex flex-col">
              <span className="text-xs text-muted uppercase tracking-wider mb-1">
                Current Owner
              </span>
              <span
                className="font-mono text-white truncate"
                title={nftData.owner}
              >
                {nftData.owner} {isOwner && "(You)"}
              </span>
            </div>
          </div>

          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-semibold text-white">Attributes</h2>
              <span className="text-xs uppercase tracking-wider text-muted">
                {Object.keys(nftData.attributes || {}).length} traits
              </span>
            </div>

            {Object.keys(nftData.attributes || {}).length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Object.entries(nftData.attributes || {}).map(
                  ([key, value]) => (
                    <div
                      key={key}
                      className="bg-surface border border-border-color p-4 rounded-xl flex flex-col"
                    >
                      <span className="text-xs text-muted uppercase tracking-wider mb-1">
                        {key}
                      </span>
                      <span className="font-mono text-white">
                        {formatAttributeValue(value)}
                      </span>
                    </div>
                  ),
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-border-color bg-surface p-4 text-sm text-muted">
                No attributes found in the metadata JSON.
              </div>
            )}
          </div>
          {/* Transfer History (from backend sales array) */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-semibold text-white">
                Transfer History
              </h2>
              <span className="text-xs uppercase tracking-wider text-muted">
                {salesData.length} transfers
              </span>
            </div>

            {salesData.length === 0 ? (
              <div className="rounded-xl border border-border-color bg-surface p-4 text-sm text-muted">
                No transfer history available.
              </div>
            ) : (
              <div className="space-y-3">
                {salesData.map((s) => (
                  <div
                    key={s.id || s.signature}
                    className="flex items-center justify-between p-3 rounded-md border border-border-color bg-background/20"
                  >
                    <div>
                      <div className="text-sm text-white font-medium">
                        {s.nft?.name || s.mint}
                      </div>
                      <div className="text-xs text-muted">
                        {truncateAddress(s.seller)} →{" "}
                        {truncateAddress(s.buyer || "")}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-white">
                        {formatSol(s.price)} SOL
                      </div>
                      <div className="text-xs text-muted">
                        {new Date(s.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Box */}
          <div className="mt-auto p-6 rounded-2xl border border-primary/40 bg-surface/50 backdrop-blur">
            {isListed ? (
              <div className="flex flex-col">
                <span className="text-sm text-muted mb-2">Current Price</span>
                <div className="flex items-baseline gap-2 mb-6">
                  <span className="font-mono text-4xl font-bold text-white">
                    {formatSol(listingData.price)}
                  </span>
                  <span className="text-xl text-primary font-bold">SOL</span>
                </div>

                {isOwner ? (
                  <button
                    onClick={() => setShowCancelModal(true)}
                    className="w-full rounded-full bg-surface border border-border-color px-6 py-4 font-semibold text-white transition-colors hover:bg-white/5"
                  >
                    Cancel Listing
                  </button>
                ) : (
                  <button
                    onClick={() => setShowBuyModal(true)}
                    className="w-full rounded-full bg-secondary hover:bg-secondary/90 px-6 py-4 font-bold text-background transition-colors text-lg"
                  >
                    Buy Now
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <span className="text-xl text-muted font-medium mb-4">
                  Not currently for sale
                </span>
                {isOwner && (
                  <button
                    onClick={() => setShowListModal(true)}
                    className="w-full rounded-full bg-primary hover:bg-primary/90 px-6 py-4 font-bold text-white transition-colors"
                  >
                    List for Sale
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {listingData ? (
        <BuyModal
          listing={listingData}
          open={showBuyModal}
          onClose={() => setShowBuyModal(false)}
        />
      ) : null}

      <ListModal
        mint={mint}
        open={showListModal}
        onClose={() => setShowListModal(false)}
        onSuccess={() => {
          setShowListModal(false);
          setIsRefreshing(true);
          // Redirect to explore after 1.5 seconds (matching modal auto-close timing)
          scheduleExploreRedirect();
        }}
      />

      {listingData && isOwner ? (
        <CancelModal
          mint={mint}
          seller={listingData.seller}
          open={showCancelModal}
          onClose={() => setShowCancelModal(false)}
          onCancel={() => {
            setShowCancelModal(false);
            setIsRefreshing(false);
            setListingData((current) =>
              current ? { ...current, active: false } : current,
            );
            void mutate(["/portfolio", publicKey?.toBase58() ?? ""]);
          }}
        />
      ) : null}
    </div>
  );
}
