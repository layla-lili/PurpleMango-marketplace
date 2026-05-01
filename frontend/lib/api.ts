export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

const getHeaders = () => ({
  "Content-Type": "application/json",
});

type JsonBody = Record<string, unknown>;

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
    return res.json();
  },

  getListing: async (mint: string) => {
    const res = await fetch(`${API}/listings/${mint}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch listing");
    return res.json();
  },

  // NFTs
  getNFT: async (mint: string) => {
    const res = await fetch(`${API}/nfts/${mint}`, { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch NFT");
    return res.json();
  },

  submitNFT: async (body: JsonBody) => {
    const res = await fetch(`${API}/nfts/submit`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Failed to submit NFT");
    return res.json();
  },

  // Portfolio
  getPortfolio: async (wallet: string) => {
    const res = await fetch(`${API}/portfolio/${wallet}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch portfolio");
    return res.json();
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
    return res.json();
  },

  getStats: async () => {
    const res = await fetch(`${API}/stats`, { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to fetch stats");
    return res.json();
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

  generateMetadata: async (image: string) => {
    const res = await fetch(`${API}/ai/generate-metadata`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ image }),
    });
    if (!res.ok) throw new Error("Failed to generate metadata");
    return res.json();
  },
};
