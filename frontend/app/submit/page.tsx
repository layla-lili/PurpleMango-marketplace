"use client";

import { FormEvent, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { api } from "@/lib/api";

export default function SubmitPage() {
  const { connected } = useWallet();
  const [form, setForm] = useState({
    mint: "",
    name: "",
    description: "",
    image: "",
    utilityType: "collectible",
  });
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("submitting");
    setMessage("");

    try {
      const result = await api.submitNFT(form);
      setStatus("success");
      setMessage(result?.message || "NFT submitted successfully.");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error ? error.message : "Failed to submit NFT.",
      );
    }
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      <div className="mb-8">
        <h1 className="font-heading text-4xl font-bold text-white">
          Submit NFT
        </h1>
        <p className="mt-2 text-muted">
          Register an existing Solana NFT in the marketplace.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl border border-border-color bg-surface p-6"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-medium text-white">Mint Address</span>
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

        <label className="space-y-2 block">
          <span className="text-sm font-medium text-white">Name</span>
          <input
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            placeholder="NFT name"
          />
        </label>

        <label className="space-y-2 block">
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
            placeholder="Short description"
          />
        </label>

        <label className="space-y-2 block">
          <span className="text-sm font-medium text-white">Image URL</span>
          <input
            value={form.image}
            onChange={(event) =>
              setForm((current) => ({ ...current, image: event.target.value }))
            }
            className="w-full rounded-2xl border border-border-color bg-background/30 px-4 py-3 text-white outline-none focus:border-primary"
            placeholder="https://..."
          />
        </label>

        <div className="rounded-2xl border border-border-color bg-background/20 p-4 text-sm text-muted">
          {connected
            ? "Wallet connected. This form will submit the NFT to the Go backend registry."
            : "Connect your wallet to submit an NFT."}
        </div>

        {message ? (
          <div
            className={`rounded-2xl border p-4 text-sm ${status === "error" ? "border-danger/40 bg-danger/10 text-danger" : "border-success/40 bg-success/10 text-success"}`}
          >
            {message}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!connected || status === "submitting"}
          className="w-full rounded-full bg-primary px-6 py-4 font-bold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "submitting" ? "Submitting..." : "Submit NFT"}
        </button>
      </form>
    </div>
  );
}
