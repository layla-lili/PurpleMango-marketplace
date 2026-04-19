import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Creating REAL seed data...\n");

  const API_URL = "http://localhost:8080/api";
  const SELLER = "HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG";

  // Tea NFT definitions
  const teas = [
    {
      name: "Real Token NFT",
      description: "This should have a real on-chain token mint address",
      image: "https://images.unsplash.com/photo-1552820728-8ac41f1b4601?w=400",
    },
    {
      name: "Tea2",
      description: "tea2 mint",
      image:
        "https://www.cleaneatingkitchen.com/wp-content/uploads/2022/08/teacup-with-mint-tea-hero.jpg",
    },
    {
      name: "Ice Tea",
      description: "With Mint....",
      image:
        "https://neighborfoodblog.com/wp-content/uploads/2016/06/iced-mint-tea-recipe-2.jpg",
    },
    {
      name: "Karak Tea",
      description: "With cardmon...",
      image:
        "https://falasteenifoodie.com/wp-content/uploads/2023/01/DSC04975.jpg",
    },
    {
      name: "camellia tea",
      description: "With Honey",
      image:
        "https://images.immediate.co.uk/production/volatile/sites/30/2020/06/Chamomile-tea-in-a-tea-cup-61063da.jpg",
    },
    {
      name: "Green Tea",
      description: "With Lemon...",
      image:
        "https://www.vahdam.com/cdn/shop/articles/Green_Tea_Header_copy.jpg?v=1714738610&width=2048",
    },
    {
      name: "Matcha",
      description: "With Milk...",
      image:
        "https://gimmedelicious.com/wp-content/uploads/2018/03/Iced-Matcha-Latte2.jpg",
    },
    {
      name: "zattar Tea",
      description: "healthy",
      image:
        "https://sc02.alicdn.com/kf/Hf877d45204384b8889f79e3d62a88844T.png",
    },
    {
      name: "hibiscus tea",
      description: "With orange..",
      image:
        "https://www.trulyteas.com/cdn/shop/articles/IMG_6353_1024x1024.jpg?v=1744813882",
    },
  ];

  const createdNFTs: any[] = [];

  // Create each NFT by calling the API
  for (const tea of teas) {
    try {
      console.log(`🎨 Minting: ${tea.name}...`);

      const response = await fetch(`${API_URL}/nfts/mint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tea.name,
          owner: SELLER,
          description: tea.description,
          image: tea.image,
        }),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as any;
        console.log(
          `   ⚠️  Minting failed: ${errorData.message || "Unknown error"}`,
        );
        continue;
      }

      const data = (await response.json()) as any;
      const mintAddress = data.data.mintAddress;
      const isReal = !mintAddress.startsWith("temp_");

      console.log(`   ✅ Minted: ${mintAddress}`);
      console.log(
        `      Type: ${isReal ? "REAL on-chain ✅" : "TEMPORARY ⚠️"}`,
      );

      createdNFTs.push({
        name: tea.name,
        description: tea.description,
        image: tea.image,
        mintAddress,
        isReal,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Error: ${errorMsg}`);
    }
  }

  if (createdNFTs.length === 0) {
    console.log("\n❌ No NFTs created. Is the backend running?\n");
    await prisma.$disconnect();
    return;
  }

  // Now create listings for some of them
  console.log(`\n📋 Creating ${Math.min(4, createdNFTs.length)} listings...\n`);

  for (let i = 0; i < Math.min(4, createdNFTs.length); i++) {
    const nft = createdNFTs[i];
    const price = 2.5 + i * 1.5;

    try {
      const response = await fetch(`${API_URL}/listings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mintAddress: nft.mintAddress,
          seller: SELLER,
          price,
        }),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as any;
        console.log(
          `   ⚠️  Listing failed for ${nft.name}: ${errorData.message || "Unknown error"}`,
        );
        continue;
      }

      const data = (await response.json()) as any;
      console.log(`   ✅ Listed: ${nft.name} for ${price} SOL`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Error listing ${nft.name}: ${errorMsg}`);
    }
  }

  console.log(`\n✅ Seed complete!`);
  console.log(`   - Created ${createdNFTs.length} real NFTs`);
  console.log(`   - Created up to 4 listings`);
  console.log(`\n🌐 Visit http://localhost:3000/explore to see the listings\n`);

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error("❌ Seed error:", error);
  process.exit(1);
});
