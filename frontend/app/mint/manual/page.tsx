"use client";

import React, { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Metaplex, walletAdapterIdentity } from "@metaplex-foundation/js";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";
import { isWalletUserRejection } from "@/lib/wallet-errors";

export default function ManualMintPage() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const router = useRouter();

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [royalties, setRoyalties] = useState<number>(500); // default 5%
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!wallet || !wallet.publicKey) {
      setError("Please connect your wallet to mint.");
      return;
    }

    if (!name || !image) {
      setError("Name and image URL are required.");
      return;
    }

    setLoading(true);
    try {
      // 1) Store metadata via backend so we have an HTTP URI
      const metadata = {
        name,
        symbol: symbol || undefined,
        description,
        image,
        properties: {
          creators: [{ address: wallet.publicKey.toBase58(), share: 100 }],
        },
      } as Record<string, unknown>;

      const stored = await api.storeMetadata({ metadata });
      const uri = stored?.uri;
      if (!uri) throw new Error("Failed to store metadata");

      // 2) Use Metaplex on the client to create the mint and metadata on-chain
      const metaplex = new Metaplex(connection as any).use(
        walletAdapterIdentity(wallet as any),
      );

      const { nft } = await metaplex.nfts().create({
        uri,
        name,
        sellerFeeBasisPoints: royalties,
        symbol: symbol || undefined,
        // leave creators undefined to let metaplex use the connected wallet as creator
      });

      // 3) Redirect to the NFT detail page (chain-first detail page will pick it up)
      const mintAddress = nft?.address?.toString?.() ?? nft?.mint?.toString?.();
      if (mintAddress) {
        router.push(`/nft/${mintAddress}`);
      } else {
        setError("Mint succeeded but could not determine mint address.");
      }
    } catch (err: any) {
      if (isWalletUserRejection(err)) {
        setError("Transaction cancelled in wallet.");
        return;
      }

      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-10">
      <h1 className="font-heading text-4xl font-bold text-white mb-4">
        Mint NFT (Manual)
      </h1>
      <p className="text-muted mb-6">
        Create a standard Metaplex NFT by providing metadata and an image URL.
      </p>

      <form onSubmit={onSubmit} className="space-y-4 max-w-2xl">
        <div>
          <label className="block text-sm text-muted mb-1">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg p-3 bg-surface border border-border-color text-white"
          />
        </div>

        <div>
          <label className="block text-sm text-muted mb-1">
            Symbol (optional)
          </label>
          <input
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="w-full rounded-lg p-3 bg-surface border border-border-color text-white"
          />
        </div>

        <div>
          <label className="block text-sm text-muted mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg p-3 bg-surface border border-border-color text-white"
            rows={4}
          />
        </div>

        <div>
          <label className="block text-sm text-muted mb-1">Image URL</label>
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            className="w-full rounded-lg p-3 bg-surface border border-border-color text-white"
          />
        </div>

        <div>
          <label className="block text-sm text-muted mb-1">Royalties (%)</label>
          <input
            type="number"
            value={royalties}
            onChange={(e) => setRoyalties(Number(e.target.value))}
            className="w-32 rounded-lg p-2 bg-surface border border-border-color text-white"
            min={0}
            max={1000}
          />
        </div>

        {error ? <div className="text-red-400">{error}</div> : null}

        <div className="flex items-center gap-3">
          <button
            disabled={loading}
            className="rounded-full bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {loading ? "Minting…" : "Mint NFT"}
          </button>
          <div className="text-sm text-muted">
            Wallet: {wallet?.publicKey?.toBase58?.() ?? "Not connected"}
          </div>
        </div>
      </form>
    </div>
  );
}
