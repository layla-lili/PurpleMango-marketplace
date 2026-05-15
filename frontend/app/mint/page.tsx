"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Metaplex, walletAdapterIdentity } from "@metaplex-foundation/js";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";
import { isWalletUserRejection } from "@/lib/wallet-errors";

export default function MintPage() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    symbol: "",
    description: "",
    image: "",
  });
  const [status, setStatus] = useState<"idle" | "submitting" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!wallet || !wallet.publicKey) {
      setError("Please connect your wallet before minting.");
      return;
    }

    setStatus("submitting");

    try {
      let imageUrl = form.image;

      // If no image provided, ask AI to generate one from the name/description
      if (!imageUrl) {
        const prompt =
          form.description || form.name || "Abstract Purple Mango NFT";
        const imgRes = await api.generateImage(prompt);
        imageUrl = imgRes?.image;
      }

      // If AI returned metadata suggestion, use it; otherwise build metadata from form
      let metadataPayload: Record<string, unknown>;
      if (!form.name || !form.description) {
        // try to generate metadata from image + prompt
        const metaRes = await api.generateMetadata({
          image: imageUrl,
          prompt: form.description,
        });
        metadataPayload = metaRes?.metadata ?? {
          name: form.name || "Purple Mango Mint",
          description: form.description || "AI-assisted mint",
          image: imageUrl,
        };
      } else {
        metadataPayload = {
          name: form.name,
          symbol: form.symbol || undefined,
          description: form.description,
          image: imageUrl,
          properties: {
            creators: [{ address: wallet.publicKey.toBase58(), share: 100 }],
          },
        };
      }

      // Store metadata on backend to get stable HTTP URI
      const stored = await api.storeMetadata({ metadata: metadataPayload });
      const uri = stored?.uri;
      if (!uri) throw new Error("Failed to store metadata");

      // Mint on-chain via Metaplex using connected wallet
      const metaplex = new Metaplex(connection as any).use(
        walletAdapterIdentity(wallet as any),
      );
      const { nft } = await metaplex.nfts().create({
        uri,
        name: String(metadataPayload.name || form.name),
        symbol: String(metadataPayload.symbol || form.symbol || ""),
        sellerFeeBasisPoints: 500, // default 5% royalties, could be made configurable
      });

      const mintAddress = nft?.address?.toString?.() ?? nft?.mint?.toString?.();
      if (!mintAddress)
        throw new Error("Mint succeeded but mint address not found");

      setStatus("done");
      // Redirect to NFT detail
      router.push(`/nft/${mintAddress}`);
    } catch (err: any) {
      if (isWalletUserRejection(err)) {
        setError("Transaction cancelled in wallet.");
        setStatus("idle");
        return;
      }

      setError(err?.message || String(err));
      setStatus("idle");
    }
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">
          Mint Collection
        </h1>
        <p className="mt-2 text-muted">
          Manual mint flow for a collection or standalone NFT. AI-assisted
          minting comes next.
        </p>
      </div>

      <div className="mb-8 rounded-3xl border border-border-color bg-surface p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-heading text-xl font-bold text-white">
            Prefer AI-assisted minting?
          </h2>
          <p className="mt-1 text-muted">
            Generate image concepts and metadata automatically from a prompt.
          </p>
        </div>
        <Link
          href="/mint/ai"
          className="rounded-full bg-secondary px-5 py-3 font-bold text-background transition-colors hover:bg-secondary/90 text-center"
        >
          Open AI Mint
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid gap-5 rounded-3xl border border-border-color bg-surface p-6 md:grid-cols-2"
      >
        <label className="space-y-2 md:col-span-2">
          <span className="text-sm font-medium text-white">Name</span>
          <input
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            placeholder="Collection name"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium text-white">Symbol</span>
          <input
            value={form.symbol}
            onChange={(event) =>
              setForm((current) => ({ ...current, symbol: event.target.value }))
            }
            className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            placeholder="PMGO"
          />
        </label>
        <label className="space-y-2">
          <span className="text-sm font-medium text-white">
            Image URL (optional)
          </span>
          <input
            value={form.image}
            onChange={(event) =>
              setForm((current) => ({ ...current, image: event.target.value }))
            }
            className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            placeholder="https://... (leave empty to use AI)"
          />
        </label>
        <label className="space-y-2 md:col-span-2">
          <span className="text-sm font-medium text-white">Description</span>
          <textarea
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            className="min-h-32 w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            placeholder="Describe the collection"
          />
        </label>

        {error ? (
          <div className="md:col-span-2 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            {error}
          </div>
        ) : status === "done" ? (
          <div className="md:col-span-2 rounded-2xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            Mint successful — redirecting…
          </div>
        ) : null}

        <button
          disabled={status === "submitting"}
          type="submit"
          className="md:col-span-2 rounded-full bg-primary px-6 py-4 font-bold text-white transition-colors hover:bg-primary/90"
        >
          {status === "submitting" ? "Minting…" : "Prepare Mint"}
        </button>
      </form>
    </div>
  );
}
