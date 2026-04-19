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
import {
  createBuyTransaction,
  createListTransaction,
  confirmPurchase,
  cancelListing as cancelListingTx,
  createApprovalTransaction,
} from "../controllers/transaction.controller";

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

// Transaction endpoints (for buy/sell workflow)
router.post("/api/transactions/create-buy-tx", createBuyTransaction);
router.post("/api/transactions/list-nft", createListTransaction);
router.post("/api/transactions/confirm-purchase", confirmPurchase);
router.post("/api/transactions/cancel-listing", cancelListingTx);
router.post("/api/transactions/create-approval", createApprovalTransaction);

// Portfolio endpoint
router.get("/api/portfolio/:owner", getPortfolio);

export default router;
