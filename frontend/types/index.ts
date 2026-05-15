export interface NFT {
  mint: string;
  name: string;
  symbol: string;
  description: string;
  image: string;
  creator: string;
  owner: string;
  utilityType: "collectible" | "membership" | "license" | string;
  attributes?: Record<string, string | number>;
  royaltyBasisPoints?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Listing {
  id: string;
  mint: string;
  seller: string;
  price: number; // In lamports
  active: boolean;
  createdAt: string;
  updatedAt: string;
  signature?: string;
  nft?: NFT;
}

export interface Sale {
  id: string;
  mint: string;
  seller: string;
  buyer: string;
  price: number;
  signature: string;
  createdAt: string;
  nft?: NFT;
}

export interface PlatformStats {
  activeListings: number;
  totalSales: number;
  totalVolume: number; // In lamports
}
