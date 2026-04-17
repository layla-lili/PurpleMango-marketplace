import { z } from "zod";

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
    .max(44, "Invalid owner address"),
  image: z.string().url("Invalid image URL").optional(),
  attributes: z.record(z.string(), z.any()).optional(),
});

export const SubmitNFTSchema = z.object({
  mintAddress: z
    .string()
    .min(32, "Invalid mint address")
    .max(44, "Invalid mint address"),
});

export type CreateNFTRequest = z.infer<typeof CreateNFTSchema>;
export type SubmitNFTRequest = z.infer<typeof SubmitNFTSchema>;