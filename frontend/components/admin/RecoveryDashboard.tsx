"use client";

import { useEffect, useMemo, useState } from "react";
import { Metaplex, walletAdapterIdentity } from "@metaplex-foundation/js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  api,
  type CompleteRecoveryResponse,
  type MintRecord,
  type ReconcileListing,
  type ReconcileStatusResponse,
  type RecoveryScanResponse,
} from "@/lib/api";

type ActionState = {
  type: "idle" | "loading" | "success" | "error";
  message: string;
};

type MetadataDocument = {
  name?: string;
  symbol?: string;
  description?: string;
  image?: string;
  Name?: string;
  Symbol?: string;
  Description?: string;
  Image?: string;
};

const IPFS_GATEWAY =
  process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs";

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

const resolveMetadataUrl = (value: string) => {
  if (value.startsWith("ipfs://")) {
    return `${IPFS_GATEWAY}/${value.replace("ipfs://", "")}`;
  }

  return value;
};

const firstString = (...values: Array<string | undefined>) =>
  values
    .find((value) => typeof value === "string" && value.trim() !== "")
    ?.trim() ?? "";

const normalizeMintRecord = (record: MintRecord | null) => ({
  mintAddress: firstString(record?.MintAddress, record?.mintAddress),
  ownerWallet: firstString(record?.OwnerWallet, record?.ownerWallet),
  metadataUri: firstString(record?.MetadataURI, record?.metadataUri),
  imageUri: firstString(record?.ImageURI, record?.imageUri),
  mintTx: firstString(record?.MintTx, record?.mintTx),
  status: firstString(record?.Status, record?.status),
  recoveryNotes: firstString(record?.RecoveryNotes, record?.recoveryNotes),
});

async function loadMetadataDocument(metadataUri: string) {
  const resolvedUrl = resolveMetadataUrl(metadataUri);

  try {
    const response = await fetch(resolvedUrl, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as MetadataDocument;
  } catch (error) {
    // If IPFS fetch fails, try alternative gateways
    if (metadataUri.startsWith("ipfs://")) {
      const cid = metadataUri.replace("ipfs://", "");
      const gateways = [
        `https://ipfs.io/ipfs/${cid}`,
        `https://gateway.pinata.cloud/ipfs/${cid}`,
        `https://cloudflare-ipfs.com/ipfs/${cid}`,
      ];

      for (const gateway of gateways) {
        try {
          const response = await fetch(gateway, {
            headers: { Accept: "application/json" },
          });
          if (response.ok) {
            return (await response.json()) as MetadataDocument;
          }
        } catch {
          // Continue to next gateway
        }
      }
    }

    throw new Error(
      `Failed to fetch metadata from ${metadataUri}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export function RecoveryDashboard() {
  const { connection } = useConnection();
  const wallet = useWallet();

  const [status, setStatus] = useState<ReconcileStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncInput, setSyncInput] = useState("TestMint1");
  const [scanState, setScanState] = useState<ActionState>({
    type: "idle",
    message: "",
  });
  const [syncState, setSyncState] = useState<ActionState>({
    type: "idle",
    message: "",
  });
  const [remintState, setRemintState] = useState<ActionState>({
    type: "idle",
    message: "",
  });
  const [activeRemintMint, setActiveRemintMint] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const data = (await api.getReconcileStatus()) as ReconcileStatusResponse;
      setStatus(data);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadStatus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const staleMints = useMemo(
    () =>
      syncInput
        .split(/[\n,]+/)
        .map((mint) => mint.trim())
        .filter(Boolean),
    [syncInput],
  );

  const handleScan = async () => {
    setScanState({
      type: "loading",
      message: "Scanning active mints on chain...",
    });
    try {
      const result = (await api.scanRecovery()) as RecoveryScanResponse;
      setScanState({
        type: "success",
        message: `${result.stale_count} stale mint(s) found across ${result.scanned_count} active listing(s).`,
      });
      setSyncInput(result.stale_mints.join("\n"));
      await loadStatus();
    } catch (error) {
      setScanState({
        type: "error",
        message:
          error instanceof Error ? error.message : "Failed to scan recovery.",
      });
    }
  };

  const handleSync = async () => {
    if (staleMints.length === 0) {
      setSyncState({
        type: "error",
        message: "Enter at least one mint address.",
      });
      return;
    }

    setSyncState({ type: "loading", message: "Marking mints stale..." });
    try {
      const result = await api.syncReconciliation(staleMints);
      setSyncState({
        type: "success",
        message: `${result.stale_count} mint(s) marked stale.`,
      });
      await loadStatus();
    } catch (error) {
      setSyncState({
        type: "error",
        message:
          error instanceof Error ? error.message : "Failed to sync mints.",
      });
    }
  };

  const handleRemint = async (listing: ReconcileListing) => {
    const oldMint = firstString(listing.Mint);
    if (!oldMint) {
      setRemintState({
        type: "error",
        message: "Listing has no mint address.",
      });
      return;
    }

    if (!wallet.connected || !wallet.publicKey || !wallet.wallet) {
      setRemintState({
        type: "error",
        message: "Connect a wallet before reminting.",
      });
      return;
    }

    setActiveRemintMint(oldMint);
    setRemintState({ type: "loading", message: `Reminting ${oldMint}...` });

    try {
      const registry = normalizeMintRecord(
        (await api.getMintRecord(oldMint)) as MintRecord,
      );
      if (!registry.metadataUri) {
        throw new Error(
          `Mint registry for ${oldMint} does not include a metadata URI.`,
        );
      }

      let metadata: MetadataDocument | null = null;
      let metadataLoadError: string | null = null;

      try {
        metadata = await loadMetadataDocument(registry.metadataUri);
      } catch (err) {
        metadataLoadError =
          err instanceof Error ? err.message : "Could not load metadata";
      }

      // Use metadata if available, otherwise use defaults
      const name =
        metadata && (metadata.name || metadata.Name)
          ? firstString(metadata.name, metadata.Name)
          : oldMint;
      const symbol =
        metadata && (metadata.symbol || metadata.Symbol)
          ? firstString(metadata.symbol, metadata.Symbol)
          : "PMNGO";

      const metaplex = Metaplex.make(connection).use(
        walletAdapterIdentity(wallet.wallet.adapter),
      );

      setRemintState({
        type: "loading",
        message: `Creating NFT on-chain for ${oldMint}...${metadataLoadError ? ` (Warning: ${metadataLoadError})` : ""}`,
      });

      const metadataUriForMint = resolveMetadataUrl(registry.metadataUri);

      const { nft, response } = await metaplex.nfts().create({
        uri: metadataUriForMint,
        name,
        symbol,
        sellerFeeBasisPoints: 500,
        tokenOwner: wallet.publicKey,
      });

      const newMint = nft.mint.address.toBase58();

      setRemintState({
        type: "loading",
        message: `Finalizing recovery for ${oldMint}...`,
      });

      const result = (await api.completeRecovery({
        oldMint,
        newMint,
        mintTx: response.signature,
        ownerWallet: wallet.publicKey.toBase58(),
      })) as CompleteRecoveryResponse;

      setRemintState({
        type: "success",
        message: `${result.message} New mint: ${newMint}`,
      });
      await loadStatus();
    } catch (error) {
      setRemintState({
        type: "error",
        message:
          error instanceof Error ? error.message : "Failed to remint listing.",
      });
    } finally {
      setActiveRemintMint(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-border-color bg-linear-to-br from-surface via-surface to-background p-6 shadow-2xl shadow-black/20">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-secondary">
              Indexer backend dashboard
            </p>
            <h1 className="mt-2 font-heading text-4xl font-bold text-white md:text-5xl">
              Recovery Panel
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-muted md:text-base">
              Scan active mints against Solana RPC, flag dead listings, and
              remint from the saved metadata registry when a validator reset
              wipes out the chain state.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Needs reconcile"
              value={status?.needing_reconcile ?? 0}
            />
            <StatCard
              label="Stale mint count"
              value={status?.listings.length ?? 0}
            />
            <StatCard
              label="Sync state"
              value={loading ? "Loading" : (status?.status ?? "idle")}
            />
            <StatCard label="Known input" value={staleMints.length} />
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-border-color bg-surface/90 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-heading text-2xl font-bold text-white">
                Detect stale mints
              </h2>
              <p className="mt-1 text-sm text-muted">
                Scan active listings on chain, then use the result list to
                remint or manually override mint addresses below.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleScan}
                disabled={scanState.type === "loading"}
                className="rounded-full border border-secondary px-4 py-2 text-sm font-semibold text-secondary transition-colors hover:bg-secondary hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {scanState.type === "loading" ? "Scanning..." : "Scan chain"}
              </button>
              <button
                onClick={loadStatus}
                className="rounded-full border border-border-color px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/5"
              >
                Refresh
              </button>
            </div>
          </div>

          <textarea
            value={syncInput}
            onChange={(event) => setSyncInput(event.target.value)}
            rows={5}
            className="mt-4 w-full rounded-2xl border border-border-color bg-background/80 px-4 py-3 font-mono text-sm text-white outline-none transition-colors placeholder:text-muted focus:border-secondary"
            placeholder="TestMint1\nMintTwo..."
          />

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={handleSync}
              disabled={syncState.type === "loading"}
              className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {syncState.type === "loading" ? "Syncing..." : "Mark as stale"}
            </button>
            {scanState.message && (
              <span
                className={`text-sm ${
                  scanState.type === "error"
                    ? "text-red-300"
                    : "text-emerald-300"
                }`}
              >
                {scanState.message}
              </span>
            )}
            {syncState.message && (
              <span
                className={`text-sm ${
                  syncState.type === "error"
                    ? "text-red-300"
                    : "text-emerald-300"
                }`}
              >
                {syncState.message}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-border-color bg-surface/90 p-6">
          <h2 className="font-heading text-2xl font-bold text-white">
            Recovery summary
          </h2>
          <div className="mt-4 space-y-3 text-sm text-muted">
            <SummaryRow label="Status" value={status?.status ?? "idle"} />
            <SummaryRow
              label="Needs reconcile"
              value={status?.needing_reconcile ?? 0}
            />
            <SummaryRow
              label="Loaded listings"
              value={status?.listings.length ?? 0}
            />
            <SummaryRow
              label="Wallet"
              value={
                wallet.connected
                  ? (wallet.publicKey?.toBase58() ?? "connected")
                  : "not connected"
              }
            />
          </div>

          <div className="mt-6 rounded-2xl border border-dashed border-border-color p-4 text-sm text-muted">
            Remint uses the saved metadata URI from{" "}
            <span className="font-mono">/ai/mints/:mint</span>, mints a fresh
            NFT in your connected wallet, and remaps the DB row to the new mint.
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border-color bg-surface/90 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-bold text-white">
              Stale listings
            </h2>
            <p className="mt-1 text-sm text-muted">
              Listings returned by{" "}
              <span className="font-mono">GET /admin/reconcile-status</span>.
            </p>
          </div>
          {remintState.message && (
            <span
              className={`text-sm ${
                remintState.type === "error"
                  ? "text-red-300"
                  : "text-emerald-300"
              }`}
            >
              {remintState.message}
            </span>
          )}
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-border-color">
          <table className="min-w-full divide-y divide-border-color text-left text-sm">
            <thead className="bg-background/70 text-xs uppercase tracking-[0.2em] text-muted">
              <tr>
                <th className="px-4 py-3">Mint</th>
                <th className="px-4 py-3">Original mint</th>
                <th className="px-4 py-3">Seller</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last synced</th>
                <th className="px-4 py-3">Needs reconcile</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-color bg-surface/80">
              {loading ? (
                <tr>
                  <td className="px-4 py-6 text-muted" colSpan={7}>
                    Loading reconcile status...
                  </td>
                </tr>
              ) : (status?.listings ?? []).length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-muted" colSpan={7}>
                    No stale listings detected.
                  </td>
                </tr>
              ) : (
                status!.listings.map((listing: ReconcileListing) => {
                  const mint = firstString(listing.Mint);
                  const isWorking =
                    activeRemintMint === mint && remintState.type === "loading";

                  return (
                    <tr key={`${mint || "mint"}-${listing.ID ?? "row"}`}>
                      <td className="px-4 py-4 font-mono text-white">
                        {mint || "-"}
                      </td>
                      <td className="px-4 py-4 font-mono text-muted">
                        {firstString(listing.OriginalMint) || "-"}
                      </td>
                      <td className="px-4 py-4 text-muted">
                        {firstString(listing.Seller) || "-"}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge
                          value={firstString(listing.MintStatus) || "active"}
                        />
                      </td>
                      <td className="px-4 py-4 text-muted">
                        {formatDate(listing.LastSyncedAt)}
                      </td>
                      <td className="px-4 py-4 text-muted">
                        {listing.NeedsReconcile ? "Yes" : "No"}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          onClick={() => void handleRemint(listing)}
                          disabled={!mint || isWorking}
                          className="rounded-full border border-secondary px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-secondary transition-colors hover:bg-secondary hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isWorking ? "Reminting..." : "Remint"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-border-color bg-background/70 px-4 py-3">
      <div className="text-[10px] uppercase tracking-[0.28em] text-muted">
        {label}
      </div>
      <div className="mt-2 font-heading text-2xl font-bold text-white">
        {value}
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-color bg-background/70 px-4 py-3">
      <span>{label}</span>
      <span className="font-heading text-lg font-bold text-white">{value}</span>
    </div>
  );
}

function StatusBadge({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const tone =
    normalized === "stale"
      ? "bg-red-500/15 text-red-200 ring-1 ring-red-400/30"
      : normalized === "replaced"
        ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30"
        : "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30";

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${tone}`}
    >
      {value}
    </span>
  );
}
