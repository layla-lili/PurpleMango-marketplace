import { Request, Response } from "express";
import { AuctionService } from "../services/auction.service";
import z from "zod";

const auctionService = new AuctionService();

// Validation schemas
const CreateAuctionSchema = z.object({
  mintAddress: z.string().min(1, "Mint address is required"),
  seller: z.string().min(1, "Seller address is required"),
  minimumBidAmount: z.number().positive("Minimum bid must be positive"),
  durationHours: z.number().int().positive("Duration must be positive"),
});

const PlaceBidSchema = z.object({
  listingId: z.string().min(1, "Listing ID is required"),
  bidder: z.string().min(1, "Bidder address is required"),
  bidAmount: z.number().positive("Bid amount must be positive"),
});

const FinalizeAuctionSchema = z.object({
  listingId: z.string().min(1, "Listing ID is required"),
  seller: z.string().min(1, "Seller address is required"),
});

export const createAuction = async (req: Request, res: Response) => {
  try {
    const data = CreateAuctionSchema.parse(req.body);

    const result = await auctionService.createAuction(
      data.mintAddress,
      data.seller,
      data.minimumBidAmount,
      data.durationHours
    );

    res.status(201).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      error: error.message || "Failed to create auction",
    });
  }
};

export const placeBid = async (req: Request, res: Response) => {
  try {
    const data = PlaceBidSchema.parse(req.body);

    const result = await auctionService.placeBid(
      data.listingId,
      data.bidder,
      data.bidAmount
    );

    res.status(201).json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      error: error.message || "Failed to place bid",
    });
  }
};

export const finalizeAuction = async (req: Request, res: Response) => {
  try {
    const data = FinalizeAuctionSchema.parse(req.body);

    const result = await auctionService.finalizeAuction(
      data.listingId,
      data.seller
    );

    res.json(result);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      error: error.message || "Failed to finalize auction",
    });
  }
};

export const getAuctionDetails = async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;

    const result = await auctionService.getAuctionDetails(listingId);

    res.json(result);
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message || "Failed to fetch auction details",
    });
  }
};

export const getActiveAuctions = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 12;

    const result = await auctionService.getActiveAuctions(page, limit);

    res.json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to fetch auctions",
    });
  }
};
