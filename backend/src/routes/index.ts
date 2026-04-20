import { Router } from "express";
import {
  getNFTs,
  getNFTByMint,
  mintNFT,
  submitNFT,
  deleteNFT,
  createListing,
  getListings,
  cancelListing,
  getHealth,
  getPortfolio,
  bulkMintSeededNFTs,
} from "../controllers/nft.controller";
import {
  createBuyTransaction,
  createListTransaction,
  completePurchase,
  confirmPurchase,
  cancelListing as cancelListingTx,
  createSellerApprovalTx,
} from "../controllers/transaction.controller";
import {
  createAuction,
  placeBid,
  finalizeAuction,
  getAuctionDetails,
  getActiveAuctions,
} from "../controllers/auction.controller";

const router = Router();

// Health check
router.get("/health", getHealth);

// NFT endpoints
router.get("/api/nfts", getNFTs);
router.get("/api/nfts/:mintAddress", getNFTByMint);
router.post("/api/nfts/mint", mintNFT);
router.post("/api/nfts/submit", submitNFT);
router.delete("/api/nfts/:mintAddress", deleteNFT);

// Bulk mint endpoint (admin/dev only)
router.post("/api/nfts/bulk-mint", bulkMintSeededNFTs);

// Listing endpoints
router.get("/api/listings", getListings);
router.post("/api/listings", createListing);
router.delete("/api/listings/:listingId", cancelListing);
router.post("/api/listings/:listingId/buy", completePurchase);

// Auction endpoints
router.post("/api/auctions", createAuction);
router.get("/api/auctions", getActiveAuctions);
router.get("/api/auctions/:listingId", getAuctionDetails);
router.post("/api/auctions/:listingId/bid", placeBid);
router.post("/api/auctions/:listingId/finalize", finalizeAuction);

// Transaction endpoints (for buy/sell workflow)
router.post("/api/transactions/create-buy-tx", createBuyTransaction);
router.post("/api/transactions/list-nft", createListTransaction);
router.post("/api/transactions/confirm-purchase", confirmPurchase);
router.post("/api/transactions/cancel-listing", cancelListingTx);
router.post("/api/transactions/seller-approval", createSellerApprovalTx);

// Portfolio endpoint
router.get("/api/portfolio/:owner", getPortfolio);

export default router;
