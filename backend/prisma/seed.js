"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    console.log("🌱 Starting to seed database...\n");
    // 📌 ABOUT THESE MINT ADDRESSES:
    // - These are REAL Solana token mints created on your local test validator
    // - They were generated when you ran: POST /api/nfts/mint
    // - The backend called Solana's SPL Token program which returned these addresses
    // - They are stored in PostgreSQL and represent real on-chain NFTs
    //
    // ✏️  TO UPDATE WITH YOUR OWN DATA:
    // Option 1: Use prisma:studio to copy mint addresses from your DB
    //   $ npm run prisma:studio  →  http://localhost:5555
    // Option 2: Query API:
    //   $ curl http://localhost:8080/api/nfts | jq
    // Option 3: Check your transaction logs for "mintAddress": "..."
    // Use upsert so seed is idempotent (safe to run multiple times)
    // This means: insert if doesn't exist, update if already exists
    const owner = "HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG"; // Your wallet address
    const nft1 = await prisma.nFT.upsert({
        where: { mintAddress: "CyLa9qw7jqm2rkPpBirycfBXTDXWRFHV7Dg4NSRfwrbh" },
        update: {},
        create: {
            mintAddress: "CyLa9qw7jqm2rkPpBirycfBXTDXWRFHV7Dg4NSRfwrbh",
            name: "Real Token NFT",
            description: "This should have a real on-chain token mint address",
            owner,
            image: "https://images.unsplash.com/photo-1552820728-8ac41f1b4601?w=400",
            attributes: { value: "gold", trait_type: "color" },
            isTemporary: false,
        },
    });
    const nft2 = await prisma.nFT.upsert({
        where: { mintAddress: "Eh4YYbhavVTn7yVuD4KudVzcU4bEaiiBxuCDwf9ULCtu" },
        update: {},
        create: {
            mintAddress: "Eh4YYbhavVTn7yVuD4KudVzcU4bEaiiBxuCDwf9ULCtu",
            name: "Tea2",
            description: "tea2 mint",
            owner,
            image: "https://www.cleaneatingkitchen.com/wp-content/uploads/2022/08/teacup-with-mint-tea-hero.jpg",
            attributes: {},
            isTemporary: false,
        },
    });
    const nft3 = await prisma.nFT.upsert({
        where: { mintAddress: "773UYs8BwjxESxhppir86JG1jcFN2U6j4gP2A2Vh7xXA" },
        update: {},
        create: {
            mintAddress: "773UYs8BwjxESxhppir86JG1jcFN2U6j4gP2A2Vh7xXA",
            name: "Ice Tea",
            description: "With Mint....",
            owner,
            image: "https://neighborfoodblog.com/wp-content/uploads/2016/06/iced-mint-tea-recipe-2.jpg",
            attributes: {},
            isTemporary: false,
        },
    });
    const nft4 = await prisma.nFT.upsert({
        where: { mintAddress: "6W45DF8QXvTwSHtaJPtY4BKNYzmQo26DtjjKh4XE3eKp" },
        update: {},
        create: {
            mintAddress: "6W45DF8QXvTwSHtaJPtY4BKNYzmQo26DtjjKh4XE3eKp",
            name: "Karak Tea",
            description: "With cardmon...",
            owner,
            image: "https://falasteenifoodie.com/wp-content/uploads/2023/01/DSC04975.jpg",
            attributes: {
                temperature: "hot",
                sugar: "normal",
            },
            isTemporary: false,
        },
    });
    const nft5 = await prisma.nFT.upsert({
        where: { mintAddress: "4UhPVWzUQSjhERBQSEeSph69mu8kaUvEMhfw39Fx5NiN" },
        update: {},
        create: {
            mintAddress: "4UhPVWzUQSjhERBQSEeSph69mu8kaUvEMhfw39Fx5NiN",
            name: "camellia tea",
            description: "With Honey",
            owner,
            image: "https://images.immediate.co.uk/production/volatile/sites/30/2020/06/Chamomile-tea-in-a-tea-cup-61063da.jpg",
            attributes: {},
            isTemporary: false,
        },
    });
    const nft6 = await prisma.nFT.upsert({
        where: { mintAddress: "HpEkxmCwcFsHqZ8VR7sLnuqyZaeeadx5Tka6faWCx3dW" },
        update: {},
        create: {
            mintAddress: "HpEkxmCwcFsHqZ8VR7sLnuqyZaeeadx5Tka6faWCx3dW",
            name: "Green Tea",
            description: "With Lemon...",
            owner,
            image: "https://www.vahdam.com/cdn/shop/articles/Green_Tea_Header_copy.jpg?v=1714738610&width=2048",
            attributes: {},
            isTemporary: false,
        },
    });
    const nft7 = await prisma.nFT.upsert({
        where: { mintAddress: "7J5v6xrHwyRGGXKDXLRiJrAQfhpXei4Cb6rTAPPJHuu4" },
        update: {},
        create: {
            mintAddress: "7J5v6xrHwyRGGXKDXLRiJrAQfhpXei4Cb6rTAPPJHuu4",
            name: "Matcha",
            description: "With Milk...",
            owner,
            image: "https://gimmedelicious.com/wp-content/uploads/2018/03/Iced-Matcha-Latte2.jpg",
            attributes: {},
            isTemporary: false,
        },
    });
    const nft8 = await prisma.nFT.upsert({
        where: { mintAddress: "9u8rs23h8PnjyzomAycjp6nRBso6YuVUa89txtpRrxsQ" },
        update: {},
        create: {
            mintAddress: "9u8rs23h8PnjyzomAycjp6nRBso6YuVUa89txtpRrxsQ",
            name: "zattar Tea",
            description: "healthy",
            owner,
            image: "https://sc02.alicdn.com/kf/Hf877d45204384b8889f79e3d62a88844T.png",
            attributes: {},
            isTemporary: false,
        },
    });
    const nft9 = await prisma.nFT.upsert({
        where: { mintAddress: "P6e33Aj6XiijZrbenrMtVQkKzaP9Vz1U1uGMXDbsnBV" },
        update: {},
        create: {
            mintAddress: "P6e33Aj6XiijZrbenrMtVQkKzaP9Vz1U1uGMXDbsnBV",
            name: "hibiscus tea",
            description: "With orange..",
            owner,
            image: "https://www.trulyteas.com/cdn/shop/articles/IMG_6353_1024x1024.jpg?v=1744813882",
            attributes: {},
            isTemporary: false,
        },
    });
    // Create listings so the Explore page has items for sale
    const listings = [nft1, nft3, nft4, nft6].map((nft, idx) => ({
        id: `listing-${idx + 1}-seed`,
        nftId: nft.id,
        seller: nft.owner,
        price: 2.5 + idx * 1.5, // Varied prices: 2.5, 4.0, 5.5, 7.0
        isActive: true,
    }));
    for (const listingData of listings) {
        await prisma.listing.upsert({
            where: { id: listingData.id },
            update: {},
            create: listingData,
        });
    }
    console.log("✅ Seeded 9 Real NFTs:");
    console.log("   - Real Token NFT");
    console.log("   - Tea2");
    console.log("   - Ice Tea");
    console.log("   - Karak Tea");
    console.log("   - camellia tea");
    console.log("   - Green Tea");
    console.log("   - Matcha");
    console.log("   - zattar Tea");
    console.log("   - hibiscus tea\n");
    console.log("✅ Created 4 Active Listings for exploring\n");
    console.log("🎉 Seed complete!\n");
}
main()
    .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map