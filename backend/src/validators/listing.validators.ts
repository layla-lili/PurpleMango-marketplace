import { z } from "zod";

/**
 * ✅ ZODA VALIDATOR EXPLANATION
 * Zod is a TypeScript-first validation library
 * It checks data at RUNTIME before it reaches your database/blockchain
 * Think of it as a guard at the door of your API
 *
 * Why validate?
 * - Frontend sends data, but users can manipulate it
 * - Invalid data can crash your app or corrupt database
 * - Security: prevent SQL injection, malformed addresses, etc.
 */

/**
 * CreateListingSchema: Validates when seller lists an NFT for sale
 * This schema runs on the request body before the controller processes it
 */
export const CreateListingSchema = z.object({
  // mintAddress: The Solana token address of the NFT being listed
  // z.string() = must be text (not number/object/null)
  // .min(32, ...) = Solana addresses are Base58 encoded, minimum 32 chars
  // .max(44, ...) = Maximum 44 chars for valid Base58 address
  // Custom error message shown if validation fails
  mintAddress: z
    .string()
    .min(32, "Invalid mint address")
    .max(44, "Invalid mint address"),

  // seller: Wallet address of person listing the NFT (same format as mintAddress)
  seller: z
    .string()
    .min(32, "Invalid seller address")
    .max(44, "Invalid seller address"),

  // price: How much SOL (Solana tokens) the seller wants
  // z.number() = must be a number (not string/boolean)
  // .positive() = must be greater than 0 (no free or negative listings)
  // .max(10000, ...) = Reasonable upper limit to prevent accidents
  // Example: price=2.5 means 2.5 SOL
  price: z
    .number()
    .positive("Price must be positive")
    .max(10000, "Price cannot exceed 10,000 SOL"),
});

/**
 * BuyNFTSchema: Validates when buyer completes a purchase
 * After buyer signs transaction in their wallet, we validate the submission
 */
export const BuyNFTSchema = z.object({
  // buyer: Wallet address of the person buying the NFT
  buyer: z
    .string()
    .min(32, "Invalid buyer address")
    .max(44, "Invalid buyer address"),

  // transactionHash: The unique ID of the Solana transaction
  // After the buyer signs and sends a transaction, they submit this hash
  // We use this to verify on-chain that the transaction actually happened
  // z.string().min(1) = must be non-empty string
  transactionHash: z.string().min(1, "Transaction hash is required"),
});

/**
 * Type Inference: z.infer extracts TypeScript types from Zod schemas
 * This creates a TypeScript type that matches the validated data
 * Benefits: IDE autocomplete + type safety + runtime validation in one place
 * Example: CreateListingRequest = { mintAddress: string, seller: string, price: number }
 */
export type CreateListingRequest = z.infer<typeof CreateListingSchema>;
export type BuyNFTRequest = z.infer<typeof BuyNFTSchema>;
