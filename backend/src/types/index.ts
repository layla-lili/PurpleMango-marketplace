// Request/Response Types
export interface CreateNftRequest {
  name: string;
  description?: string;
  image?: string;
  owner: string;
  collection?: string;
  attributes?: Array<{
    trait_type: string;
    value: string;
  }>;
}

export interface SubmitNftRequest {
  mintAddress: string;
}

export interface CreateListingRequest {
  mintAddress: string;
  seller: string;
  price: number; // in lamports
}

export interface BuyNftRequest {
  buyer: string;
  signature: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

// NFT Types
export interface NFTMetadata {
  name: string;
  symbol?: string;
  description?: string;
  image?: string;
  attributes?: Array<{
    trait_type: string;
    value: string;
  }>;
  external_url?: string;
}

export interface NFTRecord {
  id: string;
  mintAddress: string;
  name: string;
  symbol: string;
  description: string | null;
  image: string | null;
  owner: string;
  attributes: string; // JSON string
  createdAt: Date;
  updatedAt: Date;
}

export interface ListingRecord {
  id: string;
  mintAddress: string;
  seller: string;
  price: number;
  isActive: boolean;
  createdAt: Date;
  endedAt: Date | null;
}

// Solana Types
export interface MintResult {
  success: boolean;
  mintAddress: string;
  transactionHash?: string;
  isTemporary: boolean;
  message: string;
}
