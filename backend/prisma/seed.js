"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const web3_js_1 = require("@solana/web3.js");
const prisma = new client_1.PrismaClient();
// Helper function to generate valid Solana addresses from seeds
function generateMintAddress(seed) {
    const seedArray = new Uint8Array(32);
    const seedBuffer = Buffer.from(seed.padEnd(32, "0"));
    seedArray.set(seedBuffer.slice(0, 32));
    const keypair = web3_js_1.Keypair.fromSeed(seedArray);
    return keypair.publicKey.toString();
}
async function main() {
    console.log("🌱 Starting comprehensive seed database...\n");
    // 🔐 Two test wallets created with solana-keygen
    const seller = "A5HLTi3EtHSsFk4Thgfj4fwdPD3Jp9MdExDxJZCgNUkq"; // Seller account
    const buyer = "EJFM3CZMHTEWbtLBRWhRRvaAWUR3CpzZZ2twGe1sd8Wt"; // Buyer account
    let ownerIndex = 0;
    const owners = [seller, buyer];
    function getNextOwner() {
        const owner = owners[ownerIndex % 2];
        ownerIndex++;
        return owner;
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🍵 TEA ART COLLECTION (5 NFTs)
    // ═══════════════════════════════════════════════════════════════════════════════════
    console.log("🍵 Seeding Tea Art Collection...");
    const teaNFTs = [
        {
            mintAddress: generateMintAddress("tea_art_earl_grey_01"),
            name: "Earl Grey Premium",
            description: "Classic British black tea with bergamot notes",
            image: "https://picsum.photos/500/500?random=1",
            attributes: {
                type: "black_tea",
                flavor: "bergamot",
                temperature: "hot",
                origin: "britain",
                grade: "premium",
                rarity: "common",
            },
            collection: "tea_art",
        },
        {
            mintAddress: generateMintAddress("tea_art_matcha_02"),
            name: "Matcha Zen Dreams",
            description: "Vibrant green matcha from the mountains of Japan",
            image: "https://picsum.photos/500/500?random=2",
            attributes: {
                type: "green_tea",
                flavor: "matcha",
                temperature: "hot",
                origin: "japan",
                grade: "premium",
                rarity: "rare",
            },
            collection: "tea_art",
        },
        {
            mintAddress: generateMintAddress("tea_art_mint_03"),
            name: "Mint Refresher Iced",
            description: "Cool and crisp herbal mint blend",
            image: "https://picsum.photos/500/500?random=3",
            attributes: {
                type: "herbal",
                flavor: "mint",
                temperature: "cold",
                origin: "middle_east",
                grade: "first",
                rarity: "common",
            },
            collection: "tea_art",
        },
        {
            mintAddress: generateMintAddress("tea_art_karak_04"),
            name: "Karak Spiced Chai",
            description: "Rich and aromatic Indian chai with spices",
            image: "https://picsum.photos/500/500?random=4",
            attributes: {
                type: "black_tea",
                flavor: "cardamom",
                temperature: "hot",
                origin: "india",
                grade: "premium",
                rarity: "epic",
            },
            collection: "tea_art",
        },
        {
            mintAddress: generateMintAddress("tea_art_puerh_05"),
            name: "Pu-erh Ancient",
            description: "Aged Pu-erh from Yunnan province",
            image: "https://picsum.photos/500/500?random=5",
            attributes: {
                type: "pu_erh",
                flavor: "earthy",
                temperature: "hot",
                origin: "china",
                grade: "premium",
                rarity: "legendary",
            },
            collection: "tea_art",
        },
    ];
    for (const tea of teaNFTs) {
        await prisma.nFT.upsert({
            where: { mintAddress: tea.mintAddress },
            update: {
                name: tea.name,
                description: tea.description,
                image: tea.image,
                attributes: tea.attributes,
                collection: tea.collection,
            },
            create: {
                ...tea,
                owner: getNextOwner(),
                isTemporary: false,
            },
        });
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🎮 GAMING COLLECTION (5 NFTs)
    // ═══════════════════════════════════════════════════════════════════════════════════
    console.log("🎮 Seeding Gaming Collection...");
    const gamingNFTs = [
        {
            mintAddress: generateMintAddress("gaming_warrior_06"),
            name: "Fire Warrior #1",
            description: "Legendary warrior with fire element powers",
            image: "https://picsum.photos/500/500?random=6",
            attributes: {
                class: "warrior",
                level: "50",
                element: "fire",
                weapon: "sword",
                power: "250",
                rarity: "epic",
            },
            collection: "gaming",
        },
        {
            mintAddress: generateMintAddress("gaming_mage_07"),
            name: "Ice Mage #7",
            description: "Powerful frost mage with ice spells",
            image: "https://picsum.photos/500/500?random=7",
            attributes: {
                class: "mage",
                level: "45",
                element: "ice",
                weapon: "staff",
                power: "300",
                rarity: "legendary",
            },
            collection: "gaming",
        },
        {
            mintAddress: generateMintAddress("gaming_ranger_08"),
            name: "Lightning Ranger",
            description: "Swift ranger with electric arrows",
            image: "https://picsum.photos/500/500?random=8",
            attributes: {
                class: "ranger",
                level: "35",
                element: "lightning",
                weapon: "bow",
                power: "200",
                rarity: "rare",
            },
            collection: "gaming",
        },
        {
            mintAddress: generateMintAddress("gaming_druid_09"),
            name: "Nature Druid",
            description: "Druid with nature and healing powers",
            image: "https://picsum.photos/500/500?random=9",
            attributes: {
                class: "druid",
                level: "40",
                element: "nature",
                weapon: "dagger",
                power: "180",
                rarity: "rare",
            },
            collection: "gaming",
        },
        {
            mintAddress: generateMintAddress("gaming_rogue_10"),
            name: "Shadow Rogue",
            description: "Sneaky rogue master of stealth",
            image: "https://picsum.photos/500/500?random=10",
            attributes: {
                class: "rogue",
                level: "30",
                element: "shadow",
                weapon: "dagger",
                power: "150",
                rarity: "uncommon",
            },
            collection: "gaming",
        },
    ];
    for (const game of gamingNFTs) {
        await prisma.nFT.upsert({
            where: { mintAddress: game.mintAddress },
            update: {
                name: game.name,
                description: game.description,
                image: game.image,
                attributes: game.attributes,
                collection: game.collection,
            },
            create: {
                ...game,
                owner: getNextOwner(),
                isTemporary: false,
            },
        });
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🎵 MUSIC COLLECTION (4 NFTs)
    // ═══════════════════════════════════════════════════════════════════════════════════
    console.log("🎵 Seeding Music Collection...");
    const musicNFTs = [
        {
            mintAddress: generateMintAddress("music_ambient_11"),
            name: "Ambient Dreams",
            description: "Soothing ambient electronic composition",
            image: "https://picsum.photos/500/500?random=11",
            attributes: {
                genre: "ambient",
                bpm: "80",
                key: "Am",
                duration: "Extended (>10min)",
                artistRole: "composer",
                rarity: "rare",
            },
            collection: "music",
        },
        {
            mintAddress: generateMintAddress("music_hiphop_12"),
            name: "Hip-Hop Vibes",
            description: "Fresh hip-hop beat production",
            image: "https://picsum.photos/500/500?random=12",
            attributes: {
                genre: "hip-hop",
                bpm: "100",
                key: "C",
                duration: "Medium (2-5min)",
                artistRole: "producer",
                rarity: "epic",
            },
            collection: "music",
        },
        {
            mintAddress: generateMintAddress("music_jazz_13"),
            name: "Jazz Improvisation",
            description: "Classic jazz piano and upright bass",
            image: "https://picsum.photos/500/500?random=13",
            attributes: {
                genre: "jazz",
                bpm: "120",
                key: "Gm",
                duration: "Long (5-10min)",
                artistRole: "instrumentalist",
                rarity: "rare",
            },
            collection: "music",
        },
        {
            mintAddress: generateMintAddress("music_electronic_14"),
            name: "Electronic Remix",
            description: "Modern electronic dance track remix",
            image: "https://picsum.photos/500/500?random=14",
            attributes: {
                genre: "electronic",
                bpm: "140",
                key: "Dm",
                duration: "Medium (2-5min)",
                artistRole: "remixer",
                rarity: "legendary",
            },
            collection: "music",
        },
    ];
    for (const music of musicNFTs) {
        await prisma.nFT.upsert({
            where: { mintAddress: music.mintAddress },
            update: {
                name: music.name,
                description: music.description,
                image: music.image,
                attributes: music.attributes,
                collection: music.collection,
            },
            create: {
                ...music,
                owner: getNextOwner(),
                isTemporary: false,
            },
        });
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🎨 DIGITAL ART COLLECTION (4 NFTs)
    // ═══════════════════════════════════════════════════════════════════════════════════
    console.log("🎨 Seeding Digital Art Collection...");
    const artNFTs = [
        {
            mintAddress: generateMintAddress("art_neon_15"),
            name: "Neon Synthesis",
            description: "Abstract 3D digital art with neon colors",
            image: "https://picsum.photos/500/500?random=15",
            attributes: {
                medium: "3D Art",
                style: "abstract",
                mood: "vibrant",
                series: "Neon Dreams",
                edition: "1/50",
                rarity: "rare",
            },
            collection: "art",
        },
        {
            mintAddress: generateMintAddress("art_surreal_16"),
            name: "Surreal Landscapes",
            description: "Dreamlike digital painting with surreal elements",
            image: "https://picsum.photos/500/500?random=16",
            attributes: {
                medium: "Digital Painting",
                style: "surrealism",
                mood: "melancholic",
                series: "Dreams Collection",
                edition: "1/100",
                rarity: "common",
            },
            collection: "art",
        },
        {
            mintAddress: generateMintAddress("art_generative_17"),
            name: "Generative Mind",
            description: "AI-generated artwork with mathematical beauty",
            image: "https://picsum.photos/500/500?random=17",
            attributes: {
                medium: "generative",
                style: "modern",
                mood: "energetic",
                series: "AI Generation",
                edition: "1/1",
                rarity: "legendary",
            },
            collection: "art",
        },
        {
            mintAddress: generateMintAddress("art_pixel_18"),
            name: "Pixel Paradise",
            description: "Retro pixel art inspired by 80s aesthetics",
            image: "https://picsum.photos/500/500?random=18",
            attributes: {
                medium: "Vector",
                style: "modern",
                mood: "vibrant",
                series: "Retro Classics",
                edition: "5/10",
                rarity: "epic",
            },
            collection: "art",
        },
    ];
    for (const art of artNFTs) {
        await prisma.nFT.upsert({
            where: { mintAddress: art.mintAddress },
            update: {
                name: art.name,
                description: art.description,
                image: art.image,
                attributes: art.attributes,
                collection: art.collection,
            },
            create: {
                ...art,
                owner: getNextOwner(),
                isTemporary: false,
            },
        });
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🌍 GENERAL COLLECTION (3 NFTs)
    // ═══════════════════════════════════════════════════════════════════════════════════
    console.log("🌍 Seeding General Collection...");
    const generalNFTs = [
        {
            mintAddress: generateMintAddress("general_vintage_19"),
            name: "Vintage Collectible #1",
            description: "First edition general collectible",
            image: "https://picsum.photos/500/500?random=19",
            attributes: {
                rarity: "rare",
                edition: "1/1000",
                year: "2026",
                creator: "Anonymous Artist",
            },
            collection: "general",
        },
        {
            mintAddress: generateMintAddress("general_creator_20"),
            name: "Creator's Mark",
            description: "Signed digital collectible by the artist",
            image: "https://picsum.photos/500/500?random=20",
            attributes: {
                rarity: "epic",
                edition: "1/100",
                year: "2026",
                creator: "SolanaCreator",
            },
            collection: "general",
        },
        {
            mintAddress: generateMintAddress("general_limited_21"),
            name: "Limited Edition",
            description: "Exclusive limited edition collectible",
            image: "https://picsum.photos/500/500?random=21",
            attributes: {
                rarity: "legendary",
                edition: "1/10",
                year: "2026",
                creator: "Master Artist",
            },
            collection: "general",
        },
    ];
    for (const general of generalNFTs) {
        await prisma.nFT.upsert({
            where: { mintAddress: general.mintAddress },
            update: {
                name: general.name,
                description: general.description,
                image: general.image,
                attributes: general.attributes,
                collection: general.collection,
            },
            create: {
                ...general,
                owner: getNextOwner(),
                isTemporary: false,
            },
        });
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // ✅ SUMMARY & LISTINGS
    // ═══════════════════════════════════════════════════════════════════════════════════
    console.log("\n✅ Database seeded successfully!\n");
    console.log("📊 Summary:");
    console.log("   🍵 Tea Art: 5 NFTs");
    console.log("   🎮 Gaming: 5 NFTs");
    console.log("   🎵 Music: 4 NFTs");
    console.log("   🎨 Digital Art: 4 NFTs");
    console.log("   🌍 General: 3 NFTs");
    console.log("   ─────────────────────");
    console.log("   Total: 21 NFTs\n");
    console.log("👥 Owners (alternating):");
    console.log(`   Seller: ${seller}`);
    console.log(`   Buyer:  ${buyer}\n`);
    console.log("🎨 Features:");
    console.log("   ✓ Real Unsplash images for all NFTs");
    console.log("   ✓ Multiple collections with all attribute types");
    console.log("   ✓ Varied rarities (Common, Rare, Epic, Legendary)");
    console.log("   ✓ 2 test wallets alternating ownership");
    console.log("   ✓ Clear testing for buy/sell flows\n");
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