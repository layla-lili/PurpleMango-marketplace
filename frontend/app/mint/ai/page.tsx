"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { Metaplex, walletAdapterIdentity } from "@metaplex-foundation/js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { TokenStandard } from "@metaplex-foundation/mpl-token-metadata";
import { api } from "@/lib/api";
import { SOLANA_RPC_URL } from "@/lib/solana";
import { isWalletUserRejection } from "@/lib/wallet-errors";

type AIHealth = {
  available: boolean;
  base_url: string;
  model: string;
};

type GeneratedImage = {
  prompt: string;
  image: string;
  source: string;
  warning?: string;
  retryAfterSeconds?: number;
  retry_after_seconds?: number;
};

type GeneratedMetadata = {
  metadata: {
    name?: string;
    symbol?: string;
    description?: string;
    attributes?: Array<{ trait_type: string; value: string }>;
  };
  source: string;
};

type MintResult = {
  mintAddress: string;
  signature: string;
};

type StoredMetadataResponse = {
  id: string;
  uri: string;
};

const toBase64JsonDataUri = (payload: unknown) => {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return `data:application/json;base64,${btoa(binary)}`;
};

const resolveMetadataUrl = (value: string) => {
  if (value.startsWith("ipfs://")) {
    const cid = value.replace("ipfs://", "");
    return `${process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs"}/${cid}`;
  }

  return value;
};

export default function AIWeightedMintPage() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const router = useRouter();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { data: aiHealth } = useSWR<AIHealth>(
    "/ai/health",
    () => api.aiHealth(),
    {
      refreshInterval: 30_000,
      revalidateOnFocus: false,
    },
  );

  const [prompt, setPrompt] = useState(
    "A premium phygital mango sneaker with glowing gold accents and futuristic Solana energy",
  );
  const [imageResult, setImageResult] = useState<GeneratedImage | null>(null);
  const [metadataResult, setMetadataResult] =
    useState<GeneratedMetadata | null>(null);
  const [mintResult, setMintResult] = useState<MintResult | null>(null);
  const [storedMetadataUri, setStoredMetadataUri] = useState<string | null>(
    null,
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [busy, setBusy] = useState<"idle" | "image" | "metadata" | "mint">(
    "idle",
  );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const statusTone = aiHealth?.available ? "text-success" : "text-secondary";
  const statusLabel = aiHealth?.available
    ? "AI available locally"
    : "AI unavailable, using fallback generation";

  const canGenerateMetadata = useMemo(
    () => !!imageResult?.image,
    [imageResult],
  );

  useEffect(() => {
    setIsHydrated(true);

    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleGenerateImage = async () => {
    setBusy("image");
    setError("");
    setNotice("");
    try {
      const result = (await api.generateImage(prompt)) as GeneratedImage;
      setImageResult(result);
      setMetadataResult(null);

      const retryAfter =
        result.retryAfterSeconds ?? result.retry_after_seconds ?? 0;
      if (result.warning) {
        const suffix = retryAfter > 0 ? ` (retry in ~${retryAfter}s)` : "";
        setNotice(`${result.warning}${suffix}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate image.",
      );
    } finally {
      setBusy("idle");
    }
  };

  const handleGenerateMetadata = async () => {
    if (!imageResult?.image) return;

    setBusy("metadata");
    setError("");
    try {
      const result = (await api.generateMetadata({
        image: imageResult.image,
        prompt,
      })) as GeneratedMetadata;
      setMetadataResult(result);
      setStoredMetadataUri(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate metadata.",
      );
    } finally {
      setBusy("idle");
    }
  };

  const handleMint = async () => {
    if (!wallet.publicKey || !wallet.wallet) {
      setError("Connect a wallet before minting.");
      return;
    }

    if (!metadataResult?.metadata?.name || !imageResult?.image) {
      setError("Generate the image and metadata before minting.");
      return;
    }

    setBusy("mint");
    setError("");

    try {
      const healthSignal = AbortSignal.timeout(5000);
      await fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getHealth",
          params: [],
        }),
        signal: healthSignal,
      }).catch(() => {
        throw new Error(
          `Solana RPC unavailable at ${SOLANA_RPC_URL}. Start the local validator or set NEXT_PUBLIC_SOLANA_RPC_URL to a reachable RPC endpoint.`,
        );
      });

      const metaplex = Metaplex.make(connection).use(
        walletAdapterIdentity(wallet.wallet.adapter),
      );

      const metadataPayload = {
        name: metadataResult.metadata.name,
        symbol: metadataResult.metadata.symbol || "PMNGO",
        description:
          metadataResult.metadata.description ||
          "AI-generated NFT from the Purple Mango marketplace.",
        image: imageResult.image,
        attributes: metadataResult.metadata.attributes || [],
        properties: {
          category: "image",
          files: [
            {
              uri: imageResult.image,
              type: "image/png",
            },
          ],
        },
      };

      const stored = (await api.storeMetadata({
        metadata: metadataPayload,
      })) as StoredMetadataResponse;
      setStoredMetadataUri(stored.uri);

      const { nft, response } = await metaplex.nfts().create({
        uri: resolveMetadataUrl(stored.uri),
        name: metadataResult.metadata.name,
        symbol: metadataResult.metadata.symbol || "PMNGO",
        sellerFeeBasisPoints: 500,
        tokenStandard: TokenStandard.NonFungible,
        tokenOwner: wallet.publicKey,
      });

      const mintAddress = nft.mint.address.toBase58();
      const signature = response.signature;

      try {
        await api.registerMint({
          mintAddress,
          ownerWallet: wallet.publicKey.toBase58(),
          metadataUri: stored.uri,
          imageUri: imageResult.image,
          mintTx: signature,
          status: "minted",
        });
      } catch (registryErr) {
        // Mint succeeded, so only warn if registry persistence fails.
        console.warn("mint registry persistence failed:", registryErr);
      }

      setMintResult({
        mintAddress,
        signature,
      });
      redirectTimerRef.current = setTimeout(() => {
        router.push(`/nft/${mintAddress}`);
      }, 1400);
    } catch (err: unknown) {
      if (isWalletUserRejection(err)) {
        setError("Transaction cancelled in wallet.");
        return;
      }

      try {
        console.log("connection rpc endpoint:", SOLANA_RPC_URL);

        const e = err as any;
        if (e && typeof e.getLogs === "function") {
          const logs = await e.getLogs();
          console.error("sendTransaction logs:", logs);
          setError(String(logs));
        } else if (e && e.logs) {
          console.error("err.logs:", e.logs);
          setError(JSON.stringify(e.logs));
        } else if (e instanceof Error) {
          setError(e.message);
        } else if (typeof e === "string") {
          setError(e);
        } else {
          setError("Failed to mint NFT.");
        }
      } catch (inner) {
        console.error("error while logging mint error:", inner);
        setError(err instanceof Error ? err.message : "Failed to mint NFT.");
      }
    } finally {
      setBusy("idle");
    }
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-heading text-4xl font-bold text-white">
            AI Mint
          </h1>
          <p className="mt-2 text-muted">
            Generate an image concept and metadata locally through the Go
            backend.
          </p>
        </div>
        <div
          className={`rounded-full border border-border-color bg-surface px-4 py-2 text-sm font-medium ${statusTone}`}
        >
          {statusLabel}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-border-color bg-surface p-6">
          <label className="block space-y-2">
            <span className="text-sm font-medium text-white">Prompt</span>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              className="min-h-40 w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
              placeholder="Describe the collectible you want to mint"
            />
          </label>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleGenerateImage}
              disabled={busy === "image" || prompt.trim().length === 0}
              className="rounded-full bg-primary px-5 py-3 font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "image" ? "Generating image..." : "Generate Image"}
            </button>
            <button
              type="button"
              onClick={handleGenerateMetadata}
              disabled={
                !isHydrated || !canGenerateMetadata || busy === "metadata"
              }
              className="rounded-full bg-secondary px-5 py-3 font-bold text-background transition-colors hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "metadata"
                ? "Generating metadata..."
                : "Generate Metadata"}
            </button>
          </div>

          {error ? (
            <div className="mt-6 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
              {error}
            </div>
          ) : null}

          {notice ? (
            <div className="mt-4 rounded-2xl border border-secondary/40 bg-secondary/10 p-4 text-sm text-secondary">
              {notice}
            </div>
          ) : null}

          {metadataResult?.metadata ? (
            <div className="mt-6 rounded-2xl border border-border-color bg-background/20 p-5">
              <h2 className="font-heading text-2xl font-bold text-white">
                Generated Metadata
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Name</dt>
                  <dd className="text-white text-right">
                    {metadataResult.metadata.name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Symbol</dt>
                  <dd className="text-white text-right">
                    {metadataResult.metadata.symbol}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Description</dt>
                  <dd className="text-white text-right max-w-[70%]">
                    {metadataResult.metadata.description}
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}
        </section>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-border-color bg-surface p-6">
            <h2 className="font-heading text-2xl font-bold text-white">
              Preview
            </h2>
            <div className="mt-4 overflow-hidden rounded-2xl border border-border-color bg-background/20">
              {imageResult?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageResult.image}
                  alt="Generated preview"
                  className="h-auto w-full"
                />
              ) : (
                <div className="flex min-h-80 items-center justify-center px-8 py-16 text-center text-muted">
                  Generate an image to see the AI mint preview here.
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-muted">
              Source: {imageResult?.source || "waiting"}
            </p>
          </section>

          <section className="rounded-3xl border border-border-color bg-surface p-6">
            <h2 className="font-heading text-2xl font-bold text-white">
              Next Step
            </h2>
            <p className="mt-2 text-sm text-muted">
              Once the metadata looks right, mint the NFT directly from your
              connected wallet using Metaplex.
            </p>
            <button
              type="button"
              onClick={handleMint}
              disabled={
                !isHydrated ||
                !metadataResult?.metadata?.name ||
                !wallet.connected ||
                busy === "mint"
              }
              className="mt-5 w-full rounded-full bg-secondary px-5 py-3 font-bold text-background transition-colors hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "mint" ? "Minting..." : "Mint NFT"}
            </button>
            {mintResult ? (
              <div className="mt-4 rounded-2xl border border-success/40 bg-success/10 p-4 text-sm text-success">
                <div className="break-all">
                  Mint address: {mintResult.mintAddress}
                </div>
                <div className="mt-1 break-all text-xs text-success/80">
                  Signature: {mintResult.signature}
                </div>
              </div>
            ) : null}
            {storedMetadataUri ? (
              <div className="mt-3 break-all rounded-2xl border border-border-color bg-background/20 p-3 text-xs text-muted">
                Metadata URI: {storedMetadataUri}
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
