"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Modal } from "@/components/ui/Modal";
import { solToLamports, lamportsToSol } from "@/lib/utils";
import { PublicKey } from "@solana/web3.js";
import { buildListTransaction } from "@/lib/market";
import { isWalletUserRejection } from "@/lib/wallet-errors";

type ListModalProps = {
  mint: string;
  open: boolean;
  onClose: () => void;
  onCreate?: (priceLamports: bigint, signature: string) => void;
  onSuccess?: (signature: string) => void;
};

export function ListModal({
  mint,
  open,
  onClose,
  onCreate,
  onSuccess,
}: ListModalProps) {
  const { connected, publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [price, setPrice] = useState("1.00");
  const [status, setStatus] = useState<
    | "idle"
    | "building"
    | "awaiting_signature"
    | "submitting"
    | "confirming"
    | "success"
    | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const priceLamports = solToLamports(Number(price) || 0);
  const isBusy =
    status === "building" ||
    status === "awaiting_signature" ||
    status === "submitting" ||
    status === "confirming";

  const handleCreateListing = async () => {
    setErrorMessage(null);
    setSignature(null);
    try {
      const parsedPrice = Number(price);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        throw new Error("Enter a valid price greater than 0 SOL.");
      }
      if (!connected || !publicKey) throw new Error("Wallet not connected.");

      setStatus("building");
      const seller = new PublicKey(publicKey.toBase58());
      const mintPub = new PublicKey(mint);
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

      setStatus("awaiting_signature");
      const signedTransaction = await signTransaction(tx);
      const sig = await connection.sendRawTransaction(
        signedTransaction.serialize(),
        {
          skipPreflight: false,
          preflightCommitment: "confirmed",
        },
      );

      setStatus("submitting");
      setSignature(sig);

      setStatus("confirming");
      await connection.confirmTransaction(
        {
          signature: sig,
          blockhash: latest.blockhash,
          lastValidBlockHeight: latest.lastValidBlockHeight,
        },
        "confirmed",
      );

      onCreate?.(priceLamports, sig);
      onSuccess?.(sig);
      setStatus("success");
      // Auto-close modal after 1.5 seconds on success
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = setTimeout(() => {
        onClose();
        // Reset state for next listing
        setStatus("idle");
        setPrice("1.00");
        setErrorMessage(null);
        setSignature(null);
        closeTimerRef.current = null;
      }, 1500);
    } catch (err: unknown) {
      if (isWalletUserRejection(err)) {
        setStatus("idle");
        setErrorMessage(null);
        return;
      }

      setStatus("error");
      const errorMsg =
        err instanceof Error
          ? err.message
          : "Failed to create listing transaction.";
      setErrorMessage(errorMsg);

      // Check if it's an "already-listed" error
      if (errorMsg.includes("already in use")) {
        setErrorMessage(
          "This NFT is already listed. Cancel the previous listing before listing again.",
        );
      }
    }
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const statusText =
    status === "building"
      ? "Building transaction..."
      : status === "awaiting_signature"
        ? "Awaiting wallet signature..."
        : status === "submitting"
          ? "Submitting transaction..."
          : status === "confirming"
            ? "Confirming on chain..."
            : status === "success"
              ? "Listing created on chain."
              : null;

  return (
    <Modal
      open={open}
      title="List for Sale"
      description={"Prepare a listing for mint " + mint.slice(0, 8) + "..."}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-white">
            Sale price (SOL)
          </label>
          <input
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            inputMode="decimal"
            className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none transition-colors placeholder:text-muted focus:border-primary"
            placeholder="1.00"
          />
        </div>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          Estimated listing price:{" "}
          <span className="font-mono text-white">
            {lamportsToSol(priceLamports).toFixed(2)} SOL
          </span>
        </div>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          {connected
            ? "Your wallet is connected. Signing will open your wallet and submit the listing on chain."
            : "Connect your wallet to continue the listing flow."}
        </div>

        {statusText ? (
          <div className="rounded-2xl border border-secondary/40 bg-secondary/10 p-4 text-sm text-secondary">
            {statusText}
          </div>
        ) : null}

        {status === "success" && signature ? (
          <div className="rounded-2xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            Confirmed. Signature: {signature.slice(0, 12)}...
            {signature.slice(-8)}
          </div>
        ) : null}

        {status === "error" && errorMessage ? (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
            {errorMessage}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            disabled={isBusy}
            className="rounded-full border border-border-color px-5 py-3 font-medium text-white transition-colors hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            onClick={handleCreateListing}
            disabled={!connected || priceLamports <= BigInt(0) || isBusy}
            className="rounded-full bg-primary px-5 py-3 font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? "Processing..." : "List NFT"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
