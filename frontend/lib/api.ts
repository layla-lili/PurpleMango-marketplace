export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const IPFS_GATEWAY =
  process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs";

const getHeaders = () => ({
  "Content-Type": "application/json",
});

type JsonBody = Record<string, unknown>;

type RegisterMintBody = {
  mintAddress: string;
  ownerWallet: string;
  metadataUri: string;
  imageUri?: string;
  mintTx: string;
  status?: string;
};

export type ReconcileListing = {
  ID?: number;
  Mint?: string;
  Seller?: string;
  Price?: number;
  Signature?: string;
  Slot?: number;
  ListedAt?: string;
  Active?: boolean;
  MintStatus?: string;
  LastSyncedAt?: string | null;
  NeedsReconcile?: boolean;
  OriginalMint?: string;
  CreatedAt?: string;
  UpdatedAt?: string;
  DeletedAt?: string | null;
};

export type ReconcileStatusResponse = {
  status: string;
  needing_reconcile: number;
  listings: ReconcileListing[];
};

export type SyncReconciliationResponse = {
  status: string;
  stale_count: number;
  mints_reconciled: string[];
  message: string;
};

export type MarkReconciledResponse = {
  status: string;
  mint: string;
  result: string;
};

export type RecoveryScanResponse = {
  status: string;
  scanned_count: number;
  stale_count: number;
  stale_mints: string[];
  message: string;
};

export type CompleteRecoveryResponse = {
  status: string;
  oldMint: string;
  newMint: string;
  mintTx: string;
  message: string;
  listing?: ReconcileListing;
};

export type IndexerStatusResponse = {
  status: string;
  health: string;
  last_slot: number;
  last_signature: string;
  total_events: number;
  last_updated_at: string;
};

export type EventLog = {
  id?: number;
  eventName?: string;
  signature: string;
  slot: number;
  data?: Record<string, unknown>;
  createdAt: string;
};

export type EventsResponse = {
  events: EventLog[];
  count: number;
};

export type MintRecord = {
  ID?: number;
  MintAddress?: string;
  OwnerWallet?: string;
  MetadataURI?: string;
  MetadataCID?: string;
  ImageURI?: string;
  ImageCID?: string;
  MintTx?: string;
  Status?: string;
  RecoveryNotes?: string;
  CreatedAt?: string;
  UpdatedAt?: string;
  LastMintedAt?: string | null;
  LastSyncedAt?: string | null;
  id?: number;
  mintAddress?: string;
  ownerWallet?: string;
  metadataUri?: string;
  metadataCid?: string;
  imageUri?: string;
  imageCid?: string;
  mintTx?: string;
  status?: string;
  recoveryNotes?: string;
  createdAt?: string;
  updatedAt?: string;
  lastMintedAt?: string | null;
  lastSyncedAt?: string | null;
};

type RawListing = {
  ID?: number | string;
  Mint?: string;
  Seller?: string;
  Price?: number | string;
  Signature?: string;
  Slot?: number | string;
  ListedAt?: string;
  Active?: boolean;
  CreatedAt?: string;
  UpdatedAt?: string;
  DeletedAt?: string | null;
  id?: number | string;
  mint?: string;
  seller?: string;
  price?: number | string;
  signature?: string;
  slot?: number | string;
  listedAt?: string;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
  nft?: RawNFT;
  NFT?: RawNFT;
};

type RawNFT = {
  mint?: string;
  Mint?: string;
  name?: string;
  Name?: string;
  symbol?: string;
  Symbol?: string;
  description?: string;
  Description?: string;
  image?: string;
  Image?: string;
  creator?: string;
  Creator?: string;
  owner?: string;
  Owner?: string;
  utilityType?: string;
  UtilityType?: string;
  attributes?: Record<string, string | number>;
  Attributes?: Record<string, string | number>;
  createdAt?: string;
  CreatedAt?: string;
  updatedAt?: string;
  UpdatedAt?: string;
};

type RawSale = {
  ID?: number | string;
  Mint?: string;
  Buyer?: string;
  Seller?: string;
  Price?: number | string;
  Signature?: string;
  Slot?: number | string;
  SoldAt?: string;
  CreatedAt?: string;
  UpdatedAt?: string;
  DeletedAt?: string | null;
  id?: number | string;
  mint?: string;
  buyer?: string;
  seller?: string;
  price?: number | string;
  signature?: string;
  slot?: number | string;
  soldAt?: string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
  nft?: RawNFT;
  NFT?: RawNFT;
};

const toNumber = (value?: number | string) =>
  typeof value === "string" ? Number(value) : (value ?? 0);

const toSafeImage = (image?: string) => {
  if (!image) return "/file.svg";
  if (image.startsWith("ipfs://")) {
    return `${IPFS_GATEWAY}/${image.replace("ipfs://", "")}`;
  }
  return image;
};

const normalizeNFT = (nft?: RawNFT) => {
  if (!nft) return undefined;
  return {
    mint: nft.mint ?? nft.Mint ?? "",
    name: nft.name ?? nft.Name ?? "",
    symbol: nft.symbol ?? nft.Symbol ?? "",
    description: nft.description ?? nft.Description ?? "",
    image: toSafeImage(nft.image ?? nft.Image),
    creator: nft.creator ?? nft.Creator ?? "",
    owner: nft.owner ?? nft.Owner ?? "",
    // Normalize utility type values and accept common synonyms.
    utilityType: (() => {
      const raw = (
        nft.utilityType ??
        nft.UtilityType ??
        "collectible"
      ).toString();
      const ut = raw.trim().toLowerCase();
      if (ut === "collectable") return "collectible"; // common misspelling
      if (ut === "collectible" || ut === "membership" || ut === "license")
        return ut;
      return "collectible";
    })(),
    attributes: nft.attributes ?? nft.Attributes ?? {},
    createdAt: nft.createdAt ?? nft.CreatedAt ?? "",
    updatedAt: nft.updatedAt ?? nft.UpdatedAt ?? "",
  };
};

const normalizeListing = (listing: RawListing) => ({
  id: String(
    listing.ID ??
      listing.id ??
      listing.Signature ??
      listing.signature ??
      listing.Mint ??
      listing.mint ??
      "",
  ),
  mint: listing.Mint ?? listing.mint ?? "",
  seller: listing.Seller ?? listing.seller ?? "",
  price: toNumber(listing.Price ?? listing.price),
  active: listing.Active ?? listing.active ?? false,
  createdAt: listing.CreatedAt ?? listing.createdAt ?? "",
  updatedAt: listing.UpdatedAt ?? listing.updatedAt ?? "",
  nft: normalizeNFT(listing.nft ?? listing.NFT),
  signature: listing.Signature ?? listing.signature ?? "",
});

const normalizeSale = (sale: RawSale) => ({
  id: String(
    sale.ID ??
      sale.id ??
      sale.Signature ??
      sale.signature ??
      sale.Mint ??
      sale.mint ??
      "",
  ),
  mint: sale.Mint ?? sale.mint ?? "",
  seller: sale.Seller ?? sale.seller ?? "",
  buyer: sale.Buyer ?? sale.buyer ?? "",
  price: toNumber(sale.Price ?? sale.price),
  signature: sale.Signature ?? sale.signature ?? "",
  createdAt:
    sale.CreatedAt ?? sale.createdAt ?? sale.SoldAt ?? sale.soldAt ?? "",
  nft: normalizeNFT(sale.nft ?? sale.NFT),
});

export const api = {
  // Listings
  getListings: async (params?: Record<string, string>) => {
    const url = new URL(`${API}/listings`);
    if (params) {
      Object.keys(params).forEach((key) =>
        url.searchParams.append(key, params[key]),
      );
    }
    const res = await fetch(url.toString(), { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch listings");
    const data = await res.json();
    return {
      ...data,
      listings: Array.isArray(data.listings)
        ? data.listings.map(normalizeListing)
        : [],
      count: data.count ?? data.total ?? 0,
      total: data.total ?? data.count ?? 0,
    };
  },

  getListing: async (mint: string, allow404 = false) => {
    const res = await fetch(`${API}/listings/${mint}`, {
      headers: getHeaders(),
    });
    if (res.status === 404 && allow404) return null;
    if (!res.ok) throw new Error("Failed to fetch listing");
    return normalizeListing(await res.json());
  },

  // NFTs
  getNFT: async (mint: string, allow404 = false) => {
    const res = await fetch(`${API}/nfts/${mint}`, { headers: getHeaders() });
    if (res.status === 404 && allow404) return null;
    if (!res.ok) throw new Error("Failed to fetch NFT");
    const data = await res.json();
    return {
      ...data,
      listing: data.listing ? normalizeListing(data.listing) : null,
      sales: Array.isArray(data.sales) ? data.sales.map(normalizeSale) : [],
    };
  },

  submitNFT: async (body: JsonBody) => {
    const res = await fetch(`${API}/ai/register-mint`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let message = "Failed to submit NFT";
      try {
        const data = await res.json();
        message = data?.error || data?.message || message;
      } catch {
        // Ignore non-JSON error bodies.
      }
      throw new Error(message);
    }
    return res.json();
  },

  // Portfolio
  getPortfolio: async (wallet: string) => {
    const res = await fetch(`${API}/portfolio/${wallet}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch portfolio");
    const data = await res.json();
    return {
      ...data,
      active_listings: Array.isArray(data.active_listings)
        ? data.active_listings.map(normalizeListing)
        : [],
      listed: Array.isArray(data.active_listings)
        ? data.active_listings.map(normalizeListing)
        : [],
      purchases: Array.isArray(data.purchases)
        ? data.purchases.map(normalizeSale)
        : [],
      sales: Array.isArray(data.sales) ? data.sales.map(normalizeSale) : [],
    };
  },

  // Sales + Activity
  getSales: async (params?: Record<string, string>) => {
    const url = new URL(`${API}/sales`);
    if (params) {
      Object.keys(params).forEach((key) =>
        url.searchParams.append(key, params[key]),
      );
    }
    const res = await fetch(url.toString(), { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch sales");
    const data = await res.json();
    return {
      ...data,
      sales: Array.isArray(data.sales) ? data.sales.map(normalizeSale) : [],
      count: data.count ?? data.total ?? 0,
    };
  },

  getEvents: async (params?: Record<string, string>) => {
    const url = new URL(`${API}/events`);
    if (params) {
      Object.keys(params).forEach((key) =>
        url.searchParams.append(key, params[key]),
      );
    }
    const res = await fetch(url.toString(), { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch events");
    const data = await res.json();
    return {
      ...data,
      events: Array.isArray(data.events)
        ? data.events.map((event: EventLog) => ({
            ...event,
            slot: Number(event.slot),
          }))
        : [],
      count: data.count ?? 0,
    } as EventsResponse;
  },

  getStats: async () => {
    const res = await fetch(`${API}/stats`, { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch stats");
    const data = await res.json();
    return {
      activeListings: Number(data.active_listings ?? data.activeListings ?? 0),
      totalSales: Number(data.total_sales ?? data.totalSales ?? 0),
      totalVolume: Number(data.total_volume ?? data.totalVolume ?? 0),
    };
  },

  getIndexerStatus: async () => {
    const res = await fetch(`${API}/admin/indexer-status`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch indexer status");
    return res.json() as Promise<IndexerStatusResponse>;
  },

  // AI (Ollama via Go backend)
  generateImage: async (prompt: string) => {
    const res = await fetch(`${API}/ai/generate-image`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ prompt }),
    });
    if (!res.ok) throw new Error("Failed to generate image");
    return res.json();
  },

  generateMetadata: async (body: { image: string; prompt?: string }) => {
    const res = await fetch(`${API}/ai/generate-metadata`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Failed to generate metadata");
    return res.json();
  },

  storeMetadata: async (body: { metadata: Record<string, unknown> }) => {
    const res = await fetch(`${API}/ai/store-metadata`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Failed to store metadata");
    return res.json();
  },

  registerMint: async (body: RegisterMintBody) => {
    const res = await fetch(`${API}/ai/register-mint`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Failed to register mint record");
    return res.json();
  },

  getMintRecord: async (mint: string) => {
    const res = await fetch(`${API}/ai/mints/${mint}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch mint record");
    return res.json() as Promise<MintRecord>;
  },

  aiHealth: async () => {
    const res = await fetch(`${API}/ai/health`, { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch AI health");
    return res.json();
  },

  // Admin Reconciliation & Recovery
  scanRecovery: async () => {
    const res = await fetch(`${API}/admin/scan-recovery`, {
      method: "POST",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to scan chain for stale mints");
    return res.json() as Promise<RecoveryScanResponse>;
  },

  syncReconciliation: async (staleMints: string[]) => {
    const res = await fetch(`${API}/admin/sync`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ staleMints }),
    });
    if (!res.ok) throw new Error("Failed to sync reconciliation");
    return res.json();
  },

  getReconcileStatus: async () => {
    const res = await fetch(`${API}/admin/reconcile-status`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch reconcile status");
    return res.json();
  },

  markReconciled: async (mint: string) => {
    const res = await fetch(`${API}/admin/mark-reconciled`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ mint }),
    });
    if (!res.ok) throw new Error("Failed to mark reconciled");
    return res.json();
  },

  completeRecovery: async (body: {
    oldMint: string;
    newMint: string;
    mintTx: string;
    ownerWallet?: string;
  }) => {
    const res = await fetch(`${API}/admin/complete-recovery`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Failed to complete recovery");
    return res.json() as Promise<CompleteRecoveryResponse>;
  },
};
