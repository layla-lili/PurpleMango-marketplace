import { Request, Response } from "express";
import { TransactionService } from "../services/transaction.service";

import { BuyNFTSchema } from "../validators/listing.validators";
import { z } from "zod";

const transactionService = new TransactionService();

export const completePurchase = async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;
    const { buyer, transactionHash } = BuyNFTSchema.parse(req.body);

    const result = await transactionService.completePurchase(
      listingId,
      buyer,
      transactionHash,
    );

    res.json({
      success: true,
      message: "Purchase completed and verified on-chain",
      data: result,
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
      error: error.message || "Purchase failed",
    });
  }
};

export const createBuyTransaction = async (req: Request, res: Response) => {
  try {
    const { listingId, buyerAddress } = req.body;

    if (!listingId || !buyerAddress) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: listingId, buyerAddress",
      });
    }

    const result = await transactionService.createBuyTransaction(
      listingId,
      buyerAddress,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("Error creating buy transaction:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to create buy transaction",
    });
  }
};

export const createListTransaction = async (req: Request, res: Response) => {
  try {
    const { nftMintAddress, sellerAddress, price } = req.body;

    if (!nftMintAddress || !sellerAddress || !price) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: nftMintAddress, sellerAddress, price",
      });
    }

    const result = await transactionService.createListTransaction(
      nftMintAddress,
      sellerAddress,
      price,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("Error creating list transaction:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to list NFT",
    });
  }
};

export const confirmPurchase = async (req: Request, res: Response) => {
  try {
    const { listingId, buyerAddress, transactionHash } = req.body;

    if (!listingId || !buyerAddress || !transactionHash) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: listingId, buyerAddress, transactionHash",
      });
    }

    const result = await transactionService.confirmPurchase(
      listingId,
      buyerAddress,
      transactionHash,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("Error confirming purchase:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to confirm purchase",
    });
  }
};

export const cancelListing = async (req: Request, res: Response) => {
  try {
    const { listingId, ownerAddress } = req.body;

    if (!listingId || !ownerAddress) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: listingId, ownerAddress",
      });
    }

    const result = await transactionService.cancelListing(
      listingId,
      ownerAddress,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("Error canceling listing:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to cancel listing",
    });
  }
};

export const createApprovalTransaction = async (
  req: Request,
  res: Response,
) => {
  try {
    const { nftMintAddress, sellerAddress, buyerAddress } = req.body;

    if (!nftMintAddress || !sellerAddress || !buyerAddress) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: nftMintAddress, sellerAddress, buyerAddress",
      });
    }

    const result = await transactionService.createApprovalTransaction(
      nftMintAddress,
      sellerAddress,
      buyerAddress,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("Error creating approval transaction:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to create approval transaction",
    });
  }
};
