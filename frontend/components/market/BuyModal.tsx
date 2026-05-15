"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Listing } from "@/types";
import { lamportsToSol } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { PublicKey } from "@solana/web3.js";
import {
  buildBuyTransaction,
  buildInitializeMarketplaceTransaction,
  deriveMarketplacePDA,
  getMarketplaceTreasury,
} from "@/lib/market";
import { isWalletUserRejection } from "@/lib/wallet-errors";

type BuyModalProps = {
  listing: Listing;
  open: boolean;
  onClose: () => void;
};

function formatUnknownError(err: unknown): string {
  if (err instanceof Error) {
    const errorStr = err.message.toLowerCase();
    
    // Check for insufficient SOL specifically
    if (
      errorStr.includes("insufficient lamports") ||
      errorStr.includes("insufficient funds") ||
      errorStr.includes("insufficient balance")
    ) {
      return "Insufficient SOL. Your wallet does not have enough SOL to complete this purchase including network fees.";
    }
    
    const maybeLogs = (err as { logs?: string[] }).logs;
    if (Array.isArray(maybeLogs) && maybeLogs.length > 0) {
      const logsStr = maybeLogs.join(" | ").toLowerCase();
      if (
        logsStr.includes("insufficient lamports") ||
        logsStr.includes("insufficient funds")
      ) {
        return "Insufficient SOL. Your wallet does not have enough SOL to complete this purchase including network fees.";
      }
      return `${err.message} | Logs: ${maybeLogs.join(" | ")}`;
    }
    return err.message;
  }

  if (typeof err === "object" && err !== null) {
    const anyErr = err as {
      message?: string;
      error?: { message?: string; logs?: string[]; errorMessage?: string };
      logs?: string[];
      name?: string;
    };

    const message =
      anyErr.error?.message ||
      anyErr.error?.errorMessage ||
      anyErr.message ||
      anyErr.name ||
      "Failed to submit buy transaction.";
    
    const messageStr = message.toLowerCase();
    if (
      messageStr.includes("insufficient lamports") ||
      messageStr.includes("insufficient funds") ||
      messageStr.includes("insufficient balance")
    ) {
      return "Insufficient SOL. Your wallet does not have enough SOL to complete this purchase including network fees.";
    }

    const logs = anyErr.logs || anyErr.error?.logs;
    if (Array.isArray(logs) && logs.length > 0) {
      const logsStr = logs.join(" | ").toLowerCase();
      if (
        logsStr.includes("insufficient lamports") ||
        logsStr.includes("insufficient funds")
      ) {
        return "Insufficient SOL. Your wallet does not have enough SOL to complete this purchase including network fees.";
      }
      return `${message} | Logs: ${logs.join(" | ")}`;
    }

    try {
      return `${message} | Raw: ${JSON.stringify(anyErr)}`;
    } catch {
      return message;
    }
  }

  return "Failed to submit buy transaction.";
}

function checkInsufficientSOLError(err: unknown): boolean {
  const str = JSON.stringify(err).toLowerCase();
  return (
    str.includes("insufficient lamports") ||
    str.includes("insufficient funds") ||
    str.includes("insufficient balance") ||
    str.includes("lamports") && str.includes("required")
  );
}

export function BuyModal({ listing, open, onClose }: BuyModalProps) {
  const { connected, publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const router = useRouter();
  const isOwner = publicKey?.toBase58() === listing.seller;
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

  const fees = useMemo(() => {
    const marketFee = Math.floor(listing.price * 0.02);
    const creatorRoyalty = Math.floor(listing.price * 0.05);
    const total = listing.price + marketFee + creatorRoyalty;

    return { marketFee, creatorRoyalty, total };
  }, [listing.price]);

  const handlePrepareBuy = async () => {
    setErrorMessage(null);
    setSignature(null);

    try {
      if (!connected || !publicKey) throw new Error("Wallet not connected.");

      // Prevent seller from buying their own NFT
      if (publicKey.toBase58() === listing.seller) {
        throw new Error(
          "You cannot buy your own NFT. Cancel the listing instead if you want to remove it from sale.",
        );
      }

      // Check wallet balance
      const balance = await connection.getBalance(publicKey);
      if (balance < fees.total) {
        const needed = lamportsToSol(fees.total);
        const have = lamportsToSol(balance);
        throw new Error(
          `Insufficient SOL. You need ${needed.toFixed(2)} SOL but only have ${have.toFixed(2)} SOL.`,
        );
      }

      setStatus("building");
      const buyer = new PublicKey(publicKey.toBase58());
      const seller = new PublicKey(listing.seller);
      const mint = new PublicKey(listing.mint);

      const [marketplacePDA] = deriveMarketplacePDA();
      const marketplaceAccount = await connection.getAccountInfo(
        marketplacePDA,
        "confirmed",
      );

      let treasury = publicKey;

      if (!marketplaceAccount) {
        const { tx: initTx } = await buildInitializeMarketplaceTransaction({
          authority: buyer,
          treasury: buyer,
          feeBasisPoints: 0,
        });

        const initLatest = await connection.getLatestBlockhash("confirmed");
        initTx.recentBlockhash = initLatest.blockhash;
        initTx.feePayer = publicKey;

        setStatus("awaiting_signature");
        const initSignature = await sendTransaction(initTx, connection, {
          preflightCommitment: "confirmed",
        });

        setStatus("submitting");
        await connection.confirmTransaction(
          {
            signature: initSignature,
            blockhash: initLatest.blockhash,
            lastValidBlockHeight: initLatest.lastValidBlockHeight,
          },
          "confirmed",
        );

        treasury = buyer;
      } else {
        treasury = await getMarketplaceTreasury(connection);
      }

      const { tx } = await buildBuyTransaction({
        buyer,
        seller,
        mint,
        connection,
        treasury,
      });
      const latest = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = latest.blockhash;
      tx.feePayer = publicKey;

      setStatus("awaiting_signature");
      const sig = await sendTransaction(tx, connection, {
        preflightCommitment: "confirmed",
      });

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

      setStatus("success");
      try {
        onClose();
        router.push(`/nft/${listing.mint}`);
      } catch (e) {
        // ignore navigation errors
      }
    } catch (err: unknown) {
      // User-cancelled wallet prompt should not be treated as an error.
      if (isWalletUserRejection(err)) {
        setStatus("idle");
        setErrorMessage(null);
        return;
      }

      setStatus("error");
      
      // Check if it's a wallet send error with insufficient SOL
      if (checkInsufficientSOLError(err)) {
        setErrorMessage(
          "Insufficient SOL. Your wallet does not have enough SOL to complete this purchase including network fees.",
        );
      } else {
        setErrorMessage(formatUnknownError(err));
      }
    }
  };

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
              ? "Purchase confirmed on chain."
              : null;

  return (
    <Modal
      open={open}
      title="Buy NFT"
      description="Review the purchase breakdown before signing the transaction in your wallet."
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-border-color bg-background/30 p-4">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Item price</span>
            <span className="font-mono text-white">
              {lamportsToSol(listing.price).toFixed(2)} SOL
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm text-muted">
            <span>Marketplace fee (2%)</span>
            <span className="font-mono text-white">
              {lamportsToSol(fees.marketFee).toFixed(2)} SOL
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm text-muted">
            <span>Creator royalty (5%)</span>
            <span className="font-mono text-white">
              {lamportsToSol(fees.creatorRoyalty).toFixed(2)} SOL
            </span>
          </div>
          <div className="mt-4 border-t border-border-color pt-4 flex items-center justify-between">
            <span className="text-sm font-medium text-white">Total</span>
            <span className="font-heading text-2xl font-bold text-secondary">
              {lamportsToSol(fees.total).toFixed(2)} SOL
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          {isOwner
            ? "You are the seller of this listing. To remove it from sale, use the Cancel Listing option instead."
            : connected
              ? "Your wallet is connected. Signing will open your wallet and submit the purchase on chain."
              : "Connect your wallet before continuing with the purchase flow."}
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
            onClick={handlePrepareBuy}
            disabled={!connected || isBusy || isOwner}
            className="rounded-full bg-secondary px-5 py-3 font-bold text-background transition-colors hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? "Processing..." : "Buy NFT"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
