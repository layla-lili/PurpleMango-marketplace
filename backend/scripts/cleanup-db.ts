import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function cleanup() {
  console.log("🗑️  Cleaning up database...");

  try {
    // Delete in order of foreign key dependencies
    console.log("Deleting purchases...");
    const deletedPurchases = await prisma.purchase.deleteMany({});
    console.log(`✅ Deleted ${deletedPurchases.count} purchases`);

    console.log("Deleting transfers...");
    const deletedTransfers = await prisma.transfer.deleteMany({});
    console.log(`✅ Deleted ${deletedTransfers.count} transfers`);

    console.log("Deleting listings...");
    const deletedListings = await prisma.listing.deleteMany({});
    console.log(`✅ Deleted ${deletedListings.count} listings`);

    console.log("Deleting NFTs...");
    const deletedNFTs = await prisma.nFT.deleteMany({});
    console.log(`✅ Deleted ${deletedNFTs.count} NFTs`);

    console.log("\n📊 Database state after cleanup:");
    const nftCount = await prisma.nFT.count();
    const listingCount = await prisma.listing.count();
    const purchaseCount = await prisma.purchase.count();

    console.log(`  NFTs: ${nftCount}`);
    console.log(`  Listings: ${listingCount}`);
    console.log(`  Purchases: ${purchaseCount}`);

    console.log("\n✅ Database cleanup complete!");
  } catch (error) {
    console.error("❌ Error during cleanup:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

cleanup();
