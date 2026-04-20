import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export class AuctionService {
  /**
   * Create an auction listing for an NFT
   */
  async createAuction(
    mintAddress: string,
    seller: string,
    minimumBidAmount: number,
    durationHours: number
  ) {
    try {
      // Find the NFT
      const nft = await prisma.nFT.findUnique({
        where: { mintAddress },
      });

      if (!nft) {
        throw new Error("NFT not found");
      }

      // Verify seller owns the NFT
      if (nft.owner !== seller) {
        throw new Error("You do not own this NFT");
      }

      // Cancel any existing listing for this NFT
      await prisma.listing.updateMany({
        where: { nftId: nft.id, isActive: true },
        data: { isActive: false },
      });

      // Create auction listing
      const endTime = new Date();
      endTime.setHours(endTime.getHours() + durationHours);

      const listing = await prisma.listing.create({
        data: {
          nftId: nft.id,
          seller,
          price: minimumBidAmount,
          listingType: "AUCTION",
          minimumBidAmount,
          endTime,
          isActive: true,
        },
        include: {
          nft: true,
        },
      });

      return {
        success: true,
        data: listing,
        message: `Auction created for ${durationHours} hours`,
      };
    } catch (error: any) {
      throw new Error(error.message || "Failed to create auction");
    }
  }

  /**
   * Place a bid on an auction
   */
  async placeBid(listingId: string, bidder: string, bidAmount: number) {
    try {
      // Find the listing
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        include: { nft: true },
      });

      if (!listing) {
        throw new Error("Listing not found");
      }

      if (listing.listingType !== "AUCTION") {
        throw new Error("This is not an auction listing");
      }

      if (!listing.isActive) {
        throw new Error("This auction is no longer active");
      }

      // Check if auction has ended
      if (listing.endTime && new Date() > listing.endTime) {
        throw new Error("This auction has ended");
      }

      // Verify minimum bid amount
      if (bidAmount < listing.minimumBidAmount!) {
        throw new Error(
          `Bid must be at least ${listing.minimumBidAmount} SOL`
        );
      }

      // Verify bid is higher than current highest bid
      if (
        listing.highestBidAmount &&
        bidAmount <= listing.highestBidAmount
      ) {
        throw new Error(
          `Bid must be higher than current bid of ${listing.highestBidAmount} SOL`
        );
      }

      // Record the bid
      const bid = await prisma.bid.create({
        data: {
          listingId,
          bidder,
          amount: bidAmount,
        },
      });

      // Update listing with highest bidder info
      const updatedListing = await prisma.listing.update({
        where: { id: listingId },
        data: {
          highestBidder: bidder,
          highestBidAmount: bidAmount,
        },
        include: { nft: true, bids: true },
      });

      return {
        success: true,
        data: {
          listing: updatedListing,
          bid,
        },
        message: "Bid placed successfully",
      };
    } catch (error: any) {
      throw new Error(error.message || "Failed to place bid");
    }
  }

  /**
   * Finalize auction and transfer NFT to highest bidder
   */
  async finalizeAuction(listingId: string, seller: string) {
    try {
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        include: { nft: true, bids: { orderBy: { createdAt: "desc" } } },
      });

      if (!listing) {
        throw new Error("Listing not found");
      }

      if (listing.listingType !== "AUCTION") {
        throw new Error("This is not an auction listing");
      }

      // Verify seller is finalizing their own auction
      if (listing.seller !== seller) {
        throw new Error("Only the seller can finalize this auction");
      }

      // Check if auction has ended
      if (listing.endTime && new Date() <= listing.endTime) {
        throw new Error("Auction has not ended yet");
      }

      // If no bids, just deactivate listing
      if (!listing.highestBidder) {
        await prisma.listing.update({
          where: { id: listingId },
          data: { isActive: false },
        });

        return {
          success: true,
          data: null,
          message: "Auction ended with no bids",
        };
      }

      // Create a purchase record for the winning bid
      const purchase = await prisma.purchase.create({
        data: {
          listingId,
          buyer: listing.highestBidder,
          price: listing.highestBidAmount!,
        },
      });

      // Update NFT owner
      await prisma.nFT.update({
        where: { id: listing.nftId },
        data: { owner: listing.highestBidder },
      });

      // Mark listing as inactive
      await prisma.listing.update({
        where: { id: listingId },
        data: { isActive: false },
      });

      return {
        success: true,
        data: {
          purchase,
          winner: listing.highestBidder,
          winningBid: listing.highestBidAmount,
        },
        message: `Auction finalized! ${listing.highestBidder} won with ${listing.highestBidAmount} SOL bid`,
      };
    } catch (error: any) {
      throw new Error(error.message || "Failed to finalize auction");
    }
  }

  /**
   * Get auction details including all bids
   */
  async getAuctionDetails(listingId: string) {
    try {
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        include: {
          nft: true,
          bids: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!listing) {
        throw new Error("Listing not found");
      }

      if (listing.listingType !== "AUCTION") {
        throw new Error("This is not an auction listing");
      }

      return {
        success: true,
        data: listing,
      };
    } catch (error: any) {
      throw new Error(error.message || "Failed to fetch auction details");
    }
  }

  /**
   * Get all active auctions
   */
  async getActiveAuctions(page: number = 1, limit: number = 12) {
    try {
      const skip = (page - 1) * limit;

      const listings = await prisma.listing.findMany({
        where: {
          listingType: "AUCTION",
          isActive: true,
          endTime: {
            gt: new Date(), // Only auctions that haven't ended
          },
        },
        include: {
          nft: true,
          bids: true,
        },
        skip,
        take: limit,
        orderBy: { endTime: "asc" }, // Show ending soon first
      });

      const total = await prisma.listing.count({
        where: {
          listingType: "AUCTION",
          isActive: true,
          endTime: {
            gt: new Date(),
          },
        },
      });

      return {
        success: true,
        data: {
          auctions: listings,
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error: any) {
      throw new Error(error.message || "Failed to fetch auctions");
    }
  }
}
