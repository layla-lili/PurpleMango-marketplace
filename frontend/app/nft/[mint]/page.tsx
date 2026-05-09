"use client";

import React, { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Connection, PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { api } from "@/lib/api";
import { formatSol, truncateAddress } from "@/lib/utils";
import { UtilityBadge } from "@/components/nft/UtilityBadge";
import NFTDetailLoading from "./loading";
import { Listing, NFT } from "@/types";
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
}: {
  mint: string;
  name: string;
  symbol: string;
  description: string;
  image: string;
  creator: string;
  owner: string;
}): NFT => ({
  mint,
  name,
  symbol,
  description,
  image,
  creator,
  owner,
  utilityType: "collectible",
  attributes: {},
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export default function NFTDetailPage({ params }: PageProps) {
  // Extract params via React.use() unwrapping for Next.js app router
  const { mint } = use(params);
  const router = useRouter();
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const [backendNft, setBackendNft] = useState<NFT | null>(null);
  const [chainNft, setChainNft] = useState<NFT | null>(null);
  const [listingData, setListingData] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showListModal, setShowListModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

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
          api.getNFT(mint),
          api.getListing(mint),
        ]);

        if (cancelled) return;

        if (nftResponse.status === "fulfilled") {
          const nftPayload = nftResponse.value;
          const fallbackListing =
            listingResponse.status === "fulfilled"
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
          listingResponse.status === "fulfilled" ? listingResponse.value : null,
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
          setTimeout(() => {
            router.push("/explore");
          }, 1500);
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
            setIsRefreshing(true);
            // Refresh the page to show updated listing status
            setTimeout(() => {
              router.refresh();
            }, 1500);
          }}
        />
      ) : null}
    </div>
  );
}
