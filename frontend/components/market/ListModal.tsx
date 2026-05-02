"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { Modal } from "@/components/ui/Modal";
import { solToLamports, lamportsToSol } from "@/lib/utils";

type ListModalProps = {
  mint: string;
  open: boolean;
  onClose: () => void;
  onCreate?: (priceLamports: number) => void;
};

export function ListModal({ mint, open, onClose, onCreate }: ListModalProps) {
  const { connected } = useWallet();
  const [price, setPrice] = useState("1.00");
  const [status, setStatus] = useState<"idle" | "saving" | "ready">("idle");
  const priceLamports = solToLamports(Number(price) || 0);

  const handleCreateListing = () => {
    setStatus("saving");
    window.setTimeout(() => {
      onCreate?.(priceLamports);
      setStatus("ready");
    }, 700);
  };

  return (
    <Modal
      open={open}
      title="List for Sale"
      description={`Prepare a listing for mint ${mint.slice(0, 8)}...`}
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
            ? "Your wallet is connected. Next step is to hook this up to the escrow/listing transaction."
            : "Connect your wallet to continue the listing flow."}
        </div>

        {status === "ready" ? (
          <div className="rounded-2xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            Listing scaffold ready. Connect this to the on-chain listing
            instruction next.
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
            onClick={handleCreateListing}
            disabled={!connected || priceLamports <= 0 || status === "saving"}
            className="rounded-full bg-primary px-5 py-3 font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === "saving" ? "Preparing..." : "Prepare Listing"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
