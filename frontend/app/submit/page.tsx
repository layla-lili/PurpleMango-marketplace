"use client";

import { FormEvent, useMemo, useState } from "react";
import { Connection, PublicKey } from "@solana/web3.js";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { buildListTransaction } from "@/lib/market";
import { solToLamports, lamportsToSol } from "@/lib/utils";
import { isWalletUserRejection } from "@/lib/wallet-errors";

export default function SubmitPage() {
  const { connected, publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const router = useRouter();
  const ownerWallet = useMemo(() => publicKey?.toBase58() ?? "", [publicKey]);
  const [form, setForm] = useState({
    mint: "",
    price: "1.00",
    utilityType: "collectible",
  });
  const [status, setStatus] = useState<
    | "idle"
    | "registering"
    | "building_tx"
    | "awaiting_signature"
    | "listing"
    | "confirming"
    | "success"
    | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setStatus("registering");

    try {
      const mint = form.mint.trim();
      if (!mint) {
        throw new Error("NFT mint address is required.");
      }
      if (!ownerWallet) {
        throw new Error("Connect your wallet to auto-fill owner address.");
      }
      const parsedPrice = Number(form.price);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        throw new Error("Enter a valid price greater than 0 SOL.");
      }
      if (!connected || !publicKey) {
        throw new Error("Wallet not connected.");
      }

      // 1. Register mint
      await api.submitNFT({
        mintAddress: mint,
        ownerWallet,
        utilityType: form.utilityType,
      });

      // 2. Build listing transaction
      setStatus("building_tx");
      const seller = new PublicKey(publicKey.toBase58());
      const mintPub = new PublicKey(mint);
      const priceLamports = solToLamports(parsedPrice);
      const { tx } = await buildListTransaction({
        seller,
        mint: mintPub,
        priceLamports,
      });
      const latest = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = latest.blockhash;
      tx.feePayer = publicKey;

      if (!signTransaction) {
        throw new Error(
          "Connected wallet does not support transaction signing.",
        );
      }

      // 3. Sign and submit listing
      setStatus("awaiting_signature");
      const signedTx = await signTransaction(tx);

      setStatus("listing");
      const sig = await connection.sendRawTransaction(signedTx.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });

      setStatus("confirming");
      await connection.confirmTransaction(
        {
          signature: sig,
          blockhash: latest.blockhash,
          lastValidBlockHeight: latest.lastValidBlockHeight,
        },
        "confirmed",
      );

      setStatus("success");
      setMessage("NFT registered and listed successfully!");
      setForm((current) => ({ ...current, mint: "", price: "1.00" }));

      // Redirect to explore after 1.5 seconds
      setTimeout(() => {
        router.push("/explore");
      }, 1500);
    } catch (error) {
      if (isWalletUserRejection(error)) {
        setStatus("idle");
        setMessage("");
        return;
      }

      setStatus("error");
      setMessage(
        error instanceof Error ? error.message : "Failed to submit NFT.",
      );
    }
  };

  const priceLamports = solToLamports(Number(form.price) || 0);
  const isBusy =
    status === "registering" ||
    status === "building_tx" ||
    status === "awaiting_signature" ||
    status === "listing" ||
    status === "confirming";

  const statusText =
    status === "registering"
      ? "Registering NFT..."
      : status === "building_tx"
        ? "Building listing transaction..."
        : status === "awaiting_signature"
          ? "Awaiting wallet signature..."
          : status === "listing"
            ? "Submitting listing on chain..."
            : status === "confirming"
              ? "Confirming on chain..."
              : status === "success"
                ? "NFT registered and listed!"
                : null;

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">
          Submit NFT
        </h1>
        <p className="mt-2 text-muted">
          Register and list an existing Solana NFT in the marketplace.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl border border-border-color bg-surface p-6"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-medium text-white">Owner Wallet</span>
            <input
              value={ownerWallet}
              readOnly
              className="w-full rounded-2xl border border-border-color bg-background/20 px-4 py-3 text-muted outline-none"
              placeholder="Connect wallet to auto-fill"
            />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-white">NFT Mint Address</span>
            <input
              value={form.mint}
              onChange={(event) =>
                setForm((current) => ({ ...current, mint: event.target.value }))
              }
              className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
              placeholder="Mint pubkey"
            />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-white">Sale Price (SOL)</span>
            <input
              value={form.price}
              onChange={(event) =>
                setForm((current) => ({ ...current, price: event.target.value }))
              }
              inputMode="decimal"
              className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
              placeholder="1.00"
            />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-white">Utility Type</span>
            <select
              value={form.utilityType}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  utilityType: event.target.value,
                }))
              }
              className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            >
              <option value="collectible">Collectible</option>
              <option value="membership">Membership</option>
              <option value="license">License</option>
            </select>
          </label>
        </div>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          Estimated listing price:{" "}
          <span className="font-mono text-white">
            {lamportsToSol(priceLamports).toFixed(2)} SOL
          </span>
        </div>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          {connected
            ? "Wallet connected. Enter mint address and price to register and list."
            : "Connect your wallet to submit an NFT."}
        </div>

        {statusText ? (
          <div className="rounded-2xl border border-secondary/40 bg-secondary/10 p-4 text-sm text-secondary">
            {statusText}
          </div>
        ) : null}

        {message ? (
          <div
            className={`rounded-2xl border p-4 text-sm ${status === "error" ? "border-danger/40 bg-danger/10 text-danger" : "border-success/40 bg-success/10 text-success"}`}
          >
            {message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!connected || isBusy || priceLamports <= BigInt(0)}
          className="w-full rounded-full bg-primary px-6 py-4 font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isBusy ? "Processing..." : "Submit & List NFT"}
        </button>
      </form>
    </div>
  );
}
