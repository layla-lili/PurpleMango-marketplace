import { Router } from "express";
import {
  getNFTs,
  getNFTByMint,
  mintNFT,
  submitNFT,
  createListing,
  getListings,
  cancelListing,
  completePurchase,
  getHealth,
  getPortfolio,
} from "../controllers/nft.controller";

const router = Router();

// Health check
router.get("/health", getHealth);

// NFT endpoints
router.get("/api/nfts", getNFTs);
router.get("/api/nfts/:mintAddress", getNFTByMint);
router.post("/api/nfts/mint", mintNFT);
router.post("/api/nfts/submit", submitNFT);

// Listing endpoints
router.get("/api/listings", getListings);
router.post("/api/listings", createListing);
router.delete("/api/listings/:listingId", cancelListing);
router.post("/api/listings/:listingId/buy", completePurchase);

// Portfolio endpoint
router.get("/api/portfolio/:owner", getPortfolio);

export default router;
