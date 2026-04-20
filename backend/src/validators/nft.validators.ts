import { z } from "zod";
import { PublicKey } from "@solana/web3.js";

/**
 * Helper: Validate Solana address format
 * Attempts to construct a PublicKey - if it fails, the address is invalid
 */
const isSolanaAddress = (address: string): boolean => {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
};

// Schemas for validation
export const CreateNFTSchema = z.object({
  name: z
    .string()
    .min(1, "NFT name is required")
    .max(100, "Name must be 100 chars or less"),
  description: z
    .string()
    .max(500, "Description must be 500 chars or less")
    .optional(),
  owner: z
    .string()
    .min(32, "Invalid owner address")
    .max(44, "Invalid owner address")
    .refine(isSolanaAddress, "Invalid Solana address format"),
  image: z
    .string()
    .url("Image must be a valid URL (e.g., https://example.com/image.png)")
    .refine((url) => {
      // Ensure URL has proper protocol
      return url.startsWith("https://") || url.startsWith("http://");
    }, "Image URL must start with http:// or https://")
    .optional(),
  collection: z
    .enum(["general", "tea_art", "gaming", "music", "art", "other"])
    .default("general")
    .optional(),
  attributes: z.record(z.string(), z.any()).optional(),
});

export const SubmitNFTSchema = z.object({
  mintAddress: z
    .string()
    .min(32, "Invalid mint address")
    .max(44, "Invalid mint address")
    .refine(isSolanaAddress, "Invalid Solana mint address format"),
});

export type CreateNFTRequest = z.infer<typeof CreateNFTSchema>;
export type SubmitNFTRequest = z.infer<typeof SubmitNFTSchema>;
