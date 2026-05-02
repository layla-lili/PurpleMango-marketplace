"use client";

import { useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { Listing } from "@/types";
import { lamportsToSol } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";

type BuyModalProps = {
  listing: Listing;
  open: boolean;
  onClose: () => void;
};

export function BuyModal({ listing, open, onClose }: BuyModalProps) {
  const { connected } = useWallet();
  const [status, setStatus] = useState<"idle" | "preparing" | "ready">("idle");

  const fees = useMemo(() => {
    const marketFee = Math.floor(listing.price * 0.02);
    const creatorRoyalty = Math.floor(listing.price * 0.05);
    const total = listing.price + marketFee + creatorRoyalty;

    return { marketFee, creatorRoyalty, total };
  }, [listing.price]);

  const handlePrepareBuy = () => {
    setStatus("preparing");
    window.setTimeout(() => setStatus("ready"), 800);
  };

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
          {connected
            ? "Your wallet is connected. This step will soon trigger the on-chain purchase flow."
            : "Connect your wallet before continuing with the purchase flow."}
        </div>

        {status === "ready" ? (
          <div className="rounded-2xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            Transaction scaffold ready. Hook the buy handler into the Solana
            signer next.
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            className="rounded-full border border-border-color px-5 py-3 font-medium text-white transition-colors hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            onClick={handlePrepareBuy}
            disabled={!connected || status === "preparing"}
            className="rounded-full bg-secondary px-5 py-3 font-bold text-background transition-colors hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === "preparing" ? "Preparing..." : "Prepare Purchase"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
