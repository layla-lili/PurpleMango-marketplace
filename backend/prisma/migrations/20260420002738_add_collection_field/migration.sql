-- AlterTable
ALTER TABLE "NFT" ADD COLUMN     "collection" TEXT NOT NULL DEFAULT 'general';

-- CreateIndex
CREATE INDEX "NFT_collection_idx" ON "NFT"("collection");
