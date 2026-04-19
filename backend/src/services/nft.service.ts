import { randomUUID } from "crypto";
import { getDatabase } from "../config/database";
import {
  getConnection,
  getMetaplex,
  getMintAuthorityBalance,
  getMintKeypair,
} from "../config/solana";
import { NFTMetadata, CreateNftRequest, MintResult } from "../types";
import { PublicKey, Keypair } from "@solana/web3.js";
import { PrismaClient } from "@prisma/client";
import {
  createMint,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  mintTo,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Transaction } from "@solana/web3.js";

export class NFTService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = getDatabase();
  }

  /**
   * Create a temporary NFT (local minting)
   */
  public async createTemporaryNFT(data: CreateNftRequest): Promise<MintResult> {
    const tempMintId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const nft = await this.prisma.nFT.create({
      data: {
        mintAddress: tempMintId,
        name: data.name,
        description: data.description || null,
        image: data.image || undefined,
        owner: data.owner,
        attributes: data.attributes || [],
        isTemporary: true,
      },
    });

    return {
      success: true,
      mintAddress: tempMintId,
      isTemporary: true,
      message:
        "✅ NFT created (temporary local ID). Fund the mint keypair to enable on-chain minting.",
    };
  }

  /**
   * Create on-chain NFT using SPL Token program (real token mint)
   */
  public async createOnChainNFT(data: CreateNftRequest): Promise<MintResult> {
    try {
      const balance = await getMintAuthorityBalance();

      if (balance < 0.005) {
        console.warn(`Insufficient balance: ${balance.toFixed(4)} SOL`);
        // Fallback to temporary
        return this.createTemporaryNFT(data);
      }

      console.log(`🎨 Creating on-chain token mint for: ${data.name}`);

      const connection = getConnection();
      const payer = getMintKeypair();
      const owner = new PublicKey(data.owner);

      if (!payer) {
        console.warn("No payer keypair available");
        return this.createTemporaryNFT(data);
      }

      // Step 1: Create the mint
      const mint = await createMint(
        connection,
        payer,
        payer.publicKey, // mint authority (payer - we can sign)
        owner, // freeze authority
        0, // 0 decimals for NFT
      );

      const mintAddress = mint.toString();
      console.log(`✅ Token mint created: ${mintAddress}`);

      // Step 2: Create ATA for the owner
      const ownerATA = await getAssociatedTokenAddress(mint, owner);
      console.log(`✅ Owner ATA calculated: ${ownerATA.toBase58()}`);

      // Step 3: Create ATA in a transaction (payer creates and funds it)
      try {
        const ataInfo = await connection.getAccountInfo(ownerATA);
        if (!ataInfo) {
          console.log(`📝 Creating owner ATA on-chain...`);
          const createAtaTx = new Transaction().add(
            createAssociatedTokenAccountInstruction(
              payer.publicKey, // payer (pays for account creation)
              ownerATA, // associated token account address
              owner, // owner of the ATA
              mint, // mint
              TOKEN_PROGRAM_ID, // token program (5th param)
              ASSOCIATED_TOKEN_PROGRAM_ID, // ATA program (6th param) - CRITICAL!
            ),
          );

          const createAtaSignature = await connection.sendTransaction(
            createAtaTx,
            [payer],
          );
          await connection.confirmTransaction(createAtaSignature, "confirmed");
          console.log(`✅ Owner ATA created: ${createAtaSignature}`);
        }
      } catch (ataError) {
        console.error("⚠️ Error creating ATA:", ataError);
        throw new Error("Failed to create token account for owner");
      }

      // Step 4: Mint 1 token to the owner's ATA
      try {
        const mintSignature = await mintTo(
          connection,
          payer,
          mint,
          ownerATA,
          payer.publicKey, // mint authority (payer - we can sign)
          1n,
        );
        console.log(`✅ 1 NFT minted to owner's ATA: ${mintSignature}`);
      } catch (mintError) {
        console.error("❌ Failed to mint token:", mintError);
        throw new Error("Failed to mint tokens to owner account");
      }

      // Store in database
      await this.prisma.nFT.create({
        data: {
          mintAddress,
          name: data.name,
          description: data.description || null,
          image: data.image || undefined,
          owner: data.owner,
          attributes: data.attributes || [],
          isTemporary: false,
        },
      });

      return {
        success: true,
        mintAddress,
        isTemporary: false,
        message: "✅ NFT minted on Solana (real token mint)!",
      };
    } catch (error) {
      console.error("❌ On-chain minting failed:", error);
      // Fallback to temporary minting
      return this.createTemporaryNFT(data);
    }
  }

  /**
   * Submit or import an existing NFT
   */
  public async submitExistingNFT(mintAddress: string) {
    // Check if already exists
    const existing = await this.prisma.nFT.findUnique({
      where: { mintAddress },
    });

    if (existing) {
      throw new Error("NFT already exists in marketplace");
    }

    try {
      const metaplex = getMetaplex();
      const mintPublicKey = new PublicKey(mintAddress);

      console.log(`📥 Fetching NFT metadata for: ${mintAddress}`);

      const nft = await metaplex
        .nfts()
        .findByMint({ mintAddress: mintPublicKey });

      let metadata: NFTMetadata = {
        name: nft.name || "Unnamed NFT",
        symbol: nft.symbol || "NFT",
        description: "",
        image: undefined,
      };

      // Fetch full metadata if URI exists
      if (nft.uri) {
        try {
          const response = await fetch(nft.uri);
          const json = (await response.json()) as any;
          metadata = {
            name: json.name || nft.name || "Unnamed NFT",
            symbol: json.symbol || nft.symbol || "NFT",
            description: json.description || "",
            image: json.image || undefined,
            attributes: json.attributes || [],
          };
        } catch (err) {
          console.log("Could not fetch metadata JSON:", err);
        }
      }

      // Store in database
      const nftRecord = await this.prisma.nFT.create({
        data: {
          mintAddress,
          name: metadata.name,
          description: metadata.description || null,
          image: metadata.image || undefined,
          owner: nft.updateAuthorityAddress?.toString() || "",
          attributes: metadata.attributes || [],
          isTemporary: false,
        },
      });

      console.log(`✅ NFT imported: ${metadata.name}`);

      return nftRecord;
    } catch (error) {
      console.error("Error submitting NFT:", error);
      throw error;
    }
  }

  /**
   * Get all NFTs with pagination
   */
  public async getAllNFTs(page: number = 1, limit: number = 12) {
    const offset = (page - 1) * limit;

    const [nfts, total] = await Promise.all([
      this.prisma.nFT.findMany({
        skip: offset,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.nFT.count(),
    ]);

    return {
      nfts,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Get single NFT by mint address
   */
  public async getNFTByMint(mintAddress: string) {
    return this.prisma.nFT.findUnique({
      where: { mintAddress },
      include: {
        listings: {
          where: { isActive: true },
          take: 1,
        },
      },
    });
  }

  /**
   * Create listing
   */
  public async createListing(
    mintAddress: string,
    seller: string,
    price: number,
  ) {
    // Verify NFT exists
    const nft = await this.prisma.nFT.findUnique({
      where: { mintAddress },
    });

    if (!nft) {
      throw new Error("NFT not found");
    }

    // ❌ PREVENT listing temporary NFTs (those without real on-chain mints)
    if (nft.isTemporary || mintAddress.startsWith("temp_")) {
      throw new Error(
        "Cannot list temporary NFTs. Only real on-chain NFTs can be traded. Mint a new NFT to get a real token address.",
      );
    }

    return this.prisma.listing.create({
      data: {
        nftId: nft.id,
        seller,
        price,
        isActive: true,
      },
    });
  }

  /**
   * Get active listings
   */
  public async getListings(page: number = 1, limit: number = 12) {
    const offset = (page - 1) * limit;

    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where: { isActive: true },
        skip: offset,
        take: limit,
        include: {
          nft: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.listing.count({
        where: { isActive: true },
      }),
    ]);

    return {
      listings: listings.map((listing) => ({
        ...listing,
        mintAddress: listing.nft.mintAddress,
      })),
      total,
    };
  }

  /**
   * Cancel listing
   */
  public async cancelListing(listingId: string) {
    return this.prisma.listing.update({
      where: { id: listingId },
      data: { isActive: false },
    });
  }

  /**
   * Complete purchase
   */
  public async completePurchase(
    listingId: string,
    buyer: string,
    transactionHash: string,
  ) {
    // Get listing
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { nft: true },
    });

    if (!listing) {
      throw new Error("Listing not found");
    }

    // Use transaction to ensure atomicity
    return this.prisma.$transaction([
      // Update listing
      this.prisma.listing.update({
        where: { id: listingId },
        data: { isActive: false },
      }),
      // Record transfer
      this.prisma.transfer.create({
        data: {
          nftId: listing.nftId,
          from: listing.seller,
          to: buyer,
          transactionHash,
        },
      }),
      // Record purchase
      this.prisma.purchase.create({
        data: {
          listingId,
          buyer,
          price: listing.price,
          transactionHash,
        },
      }),
    ]);
  }

  /**
   * Get user's owned NFTs
   */
  public async getUserNFTs(
    owner: string,
    page: number = 1,
    limit: number = 12,
  ) {
    const offset = (page - 1) * limit;

    const [nfts, total] = await Promise.all([
      this.prisma.nFT.findMany({
        where: { owner },
        skip: offset,
        take: limit,
        include: {
          listings: {
            where: { isActive: true },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.nFT.count({
        where: { owner },
      }),
    ]);

    return {
      nfts,
      total,
      pages: Math.ceil(total / limit),
    };
  }
}
