"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

export default function MintPage() {
  const [form, setForm] = useState({
    name: "",
    symbol: "",
    description: "",
    image: "",
  });
  const [status, setStatus] = useState<"idle" | "ready">("idle");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("ready");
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

        {status === "ready" ? (
          <div className="md:col-span-2 rounded-2xl border border-success/40 bg-success/10 p-4 text-sm text-success">
            Mint form is ready. Wire this to the on-chain mint instruction and
            AI metadata generator next.
          </div>
        ) : null}

        <button
          type="submit"
          className="md:col-span-2 rounded-full bg-primary px-6 py-4 font-bold text-white transition-colors hover:bg-primary/90"
        >
          Prepare Mint
        </button>
      </form>
    </div>
  );
}
