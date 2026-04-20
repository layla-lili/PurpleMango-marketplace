import { Request, Response } from "express";
import { NFTService } from "../services/nft.service";
import {
  CreateNFTSchema,
  SubmitNFTSchema,
  CreateNFTRequest,
} from "../validators/nft.validators";
import { CreateListingSchema } from "../validators/listing.validators";
import {
  ApiResponse,
  CreateNftRequest,
  SubmitNftRequest,
  CreateListingRequest,
  BuyNftRequest,
} from "../types";
import z from "zod";

const nftService = new NFTService();

export const getNFTs = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 12;
    const collection = req.query.collection as string | undefined;
    const rarity = req.query.rarity as string | undefined;

    const result = await nftService.getAllNFTs(page, limit, collection, rarity);

    const response: ApiResponse<any> = {
      success: true,
      data: {
        nfts: result.nfts,
        total: result.total,
        page,
        limit,
        pages: result.pages,
      },
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to fetch NFTs",
    });
  }
};

export const getNFTByMint = async (req: Request, res: Response) => {
  try {
    const { mintAddress } = req.params;
    const nft = await nftService.getNFTByMint(mintAddress);

    if (!nft) {
      return res.status(404).json({
        success: false,
        error: "NFT not found",
      });
    }

    res.json({
      success: true,
      data: nft,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const mintNFT = async (req: Request, res: Response) => {
  try {
    // ✅ Validate input with Zod
    const data = CreateNFTSchema.parse(req.body);

    // Transform attributes from Record to array format if needed
    const transformedData: CreateNftRequest = {
      name: data.name,
      owner: data.owner,
      description: data.description,
      image: data.image,
      collection: data.collection || "general",
      attributes:
        data.attributes &&
        typeof data.attributes === "object" &&
        !Array.isArray(data.attributes)
          ? Object.entries(data.attributes).map(([trait_type, value]) => ({
              trait_type,
              value: String(value),
            }))
          : (data.attributes as
              | { trait_type: string; value: string }[]
              | undefined),
    };

    const result = await nftService.createOnChainNFT(transformedData);

    res.status(201).json({
      success: result.success,
      message: result.message,
      data: {
        mintAddress: result.mintAddress,
        isTemporary: result.isTemporary,
        transactionHash: result.transactionHash,
      },
    });
  } catch (error: any) {
    // ✅ Handle Zod validation errors
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: error.issues,
      });
    }

    res.status(500).json({
      success: false,
      error: error.message || "Failed to mint NFT",
    });
  }
};

export const submitNFT = async (req: Request, res: Response) => {
  try {
    // ✅ Validate input
    const { mintAddress } = SubmitNFTSchema.parse(req.body);

    const nft = await nftService.submitExistingNFT(mintAddress);

    res.status(201).json({
      success: true,
      message: "NFT submitted successfully",
      data: nft,
    });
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
      error: error.message || "Failed to submit NFT",
    });
  }
};

export const deleteNFT = async (req: Request, res: Response) => {
  try {
    const { mintAddress } = req.params;

    if (!mintAddress) {
      return res.status(400).json({
        success: false,
        error: "Mint address is required",
      });
    }

    const nft = await nftService.deleteNFT(mintAddress);

    res.json({
      success: true,
      message: `✅ NFT (${mintAddress}) deleted successfully`,
      data: nft,
    });
  } catch (error: any) {
    if (error.message.includes("not found")) {
      return res.status(404).json({
        success: false,
        error: "NFT not found",
      });
    }

    res.status(500).json({
      success: false,
      error: error.message || "Failed to delete NFT",
    });
  }
};

export const createListing = async (req: Request, res: Response) => {
  try {
    // ✅ Validate input with Zod
    const { mintAddress, seller, price } = CreateListingSchema.parse(req.body);

    const listing = await nftService.createListing(mintAddress, seller, price);

    res.status(201).json({
      success: true,
      message: "Listing created",
      data: listing,
    });
  } catch (error: any) {
    // ✅ Handle Zod validation errors
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: error.issues,
      });
    }

    res.status(400).json({
      success: false,
      error: error.message || "Failed to create listing",
    });
  }
};

export const getListings = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 12;

    const result = await nftService.getListings(page, limit);

    res.json({
      success: true,
      data: {
        listings: result.listings,
        total: result.total,
        page,
        limit,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const cancelListing = async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;

    await nftService.cancelListing(listingId);

    res.json({
      success: true,
      message: "Listing cancelled",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
};

export const completePurchase = async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;
    const { buyer, signature }: BuyNftRequest = req.body;

    if (!buyer || !signature) {
      return res.status(400).json({
        success: false,
        error: "Missing buyer or signature",
      });
    }

    await nftService.completePurchase(listingId, buyer, signature);

    res.json({
      success: true,
      message: "Purchase completed",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
};

export const getHealth = (req: Request, res: Response) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
};

export const getPortfolio = async (req: Request, res: Response) => {
  try {
    const { owner } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 12;

    if (!owner) {
      return res.status(400).json({
        success: false,
        error: "Owner address is required",
      });
    }

    const result = await nftService.getUserNFTs(owner, page, limit);

    const response: ApiResponse<any> = {
      success: true,
      data: {
        nfts: result.nfts,
        total: result.total,
        page,
        limit,
        pages: result.pages,
      },
    };

    res.json(response);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to fetch portfolio",
    });
  }
};

export const bulkMintSeededNFTs = async (req: Request, res: Response) => {
  try {
    console.log("📥 Bulk mint request received");

    const result = await nftService.bulkMintSeededNFTs();

    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error: any) {
    console.error("❌ Bulk mint error:", error.message);
    res.status(400).json({
      success: false,
      error: error.message || "Failed to bulk mint seeded NFTs",
    });
  }
};
