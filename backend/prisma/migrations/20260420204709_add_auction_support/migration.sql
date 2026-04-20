-- CreateEnum
CREATE TYPE "ListingType" AS ENUM ('FIXED', 'AUCTION');

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "endTime" TIMESTAMP(3),
ADD COLUMN     "highestBidAmount" DOUBLE PRECISION,
ADD COLUMN     "highestBidder" TEXT,
ADD COLUMN     "listingType" "ListingType" NOT NULL DEFAULT 'FIXED',
ADD COLUMN     "minimumBidAmount" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "Bid" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "bidder" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "transactionHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bid_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Bid_bidder_idx" ON "Bid"("bidder");

-- CreateIndex
CREATE INDEX "Bid_listingId_idx" ON "Bid"("listingId");

-- CreateIndex
CREATE INDEX "Listing_listingType_idx" ON "Listing"("listingType");

-- CreateIndex
CREATE INDEX "Listing_endTime_idx" ON "Listing"("endTime");

-- AddForeignKey
ALTER TABLE "Bid" ADD CONSTRAINT "Bid_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
