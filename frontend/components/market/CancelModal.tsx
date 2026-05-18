"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Modal } from "@/components/ui/Modal";
import { PublicKey } from "@solana/web3.js";
import { buildCancelTransaction } from "@/lib/market";
import { isWalletUserRejection } from "@/lib/wallet-errors";

type CancelModalProps = {
  mint: string;
  seller: string;
  open: boolean;
  onClose: () => void;
  onCancel?: (signature: string) => void;
};

export function CancelModal({
  mint,
  seller,
  open,
  onClose,
  onCancel,
}: CancelModalProps) {
  const { connected, publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
  const isBusy =
    status === "building" ||
    status === "awaiting_signature" ||
    status === "submitting" ||
    status === "confirming";

  const handleCancelListing = async () => {
    setErrorMessage(null);
    setSignature(null);

    try {
      if (!connected || !publicKey) throw new Error("Wallet not connected.");

      // Verify that the connected wallet is the seller
      if (publicKey.toBase58() !== seller) {
        throw new Error("Only the listing seller can cancel this listing.");
      }

      setStatus("building");
      const sellerPub = new PublicKey(seller);
      const mintPub = new PublicKey(mint);

      const { tx } = await buildCancelTransaction({
        seller: sellerPub,
        mint: mintPub,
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

      onCancel?.(sig);
      setStatus("success");

      // Auto-close modal after 1.5 seconds on success
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = setTimeout(() => {
        onClose();
        // Reset state for next operation
        setStatus("idle");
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

      try {
        const e = err as any;
        if (e && typeof e.getLogs === "function") {
          const logs = await e.getLogs();
          setErrorMessage(Array.isArray(logs) ? logs.join("\n") : String(logs));
        } else if (e && e.logs) {
          setErrorMessage(JSON.stringify(e.logs));
        } else if (e instanceof Error) {
          setErrorMessage(e.message);
        } else if (typeof e === "string") {
          setErrorMessage(e);
        } else {
          setErrorMessage("Failed to cancel listing transaction.");
        }
      } catch (inner) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to cancel listing.",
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
              ? "Listing cancelled on chain."
              : null;

  return (
    <Modal
      open={open}
      title="Cancel Listing"
      description={`Cancel the listing for mint ${mint.slice(0, 8)}...`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          This action will cancel your active listing and return the NFT to your
          wallet.
        </div>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          {connected && publicKey?.toBase58() === seller
            ? "Your wallet is connected and authorized as the seller. Signing will open your wallet and submit the cancellation on chain."
            : connected
              ? "You are not the seller of this listing and cannot cancel it."
              : "Connect your wallet to continue the cancellation flow."}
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
            Close
          </button>
          <button
            onClick={handleCancelListing}
            disabled={!connected || publicKey?.toBase58() !== seller || isBusy}
            className={`rounded-full px-5 py-3 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              status === "confirming" ||
              status === "submitting" ||
              status === "awaiting_signature"
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-transparent text-red-600 border border-red-600 hover:bg-red-50"
            }`}
          >
            {isBusy ? "Processing..." : "Cancel Listing"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
