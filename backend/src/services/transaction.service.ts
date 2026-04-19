import {
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  Connection,
} from "@solana/web3.js";
import {
  createTransferInstruction,
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createApproveInstruction,
} from "@solana/spl-token";
import { getConnection, getMintKeypair } from "../config/solana";
import { verifyTransaction } from "../utils/tx-verification";
import { getDatabase } from "../config/database";

export class TransactionService {
  private prisma = getDatabase();

  /**
   * Create an approval transaction for a seller to approve NFT transfer
   * Seller signs this to allow the buyer to transfer their NFT
   */
  public async createApprovalTransaction(
    nftMintAddress: string,
    sellerAddress: string,
    buyerAddress: string,
  ): Promise<{ transaction: string; message: string }> {
    const connection = getConnection();
    const seller = new PublicKey(sellerAddress);
    const buyer = new PublicKey(buyerAddress);
    const nftMint = new PublicKey(nftMintAddress);

    try {
      // Detect which program owns the NFT mint
      let tokenProgramId = TOKEN_PROGRAM_ID;
      try {
        const mintAccountInfo = await connection.getAccountInfo(nftMint);
        if (mintAccountInfo) {
          tokenProgramId = mintAccountInfo.owner;
          console.log(
            `✅ NFT Mint program detected (approval): ${tokenProgramId.toBase58()}`,
          );
        }
      } catch (error) {
        console.warn(
          `⚠️ Could not fetch mint account info for approval, using default TOKEN_PROGRAM_ID`,
        );
      }

      const sellerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        seller,
        false,
        tokenProgramId,
      );

      // Create approval transaction
      const transaction = new Transaction();

      // Instruction: Approve buyer to transfer this NFT
      const approveIx = createApproveInstruction(
        sellerTokenAccount, // token account to approve from
        buyer, // delegate (spender)
        seller, // owner of the token account
        1n, // amount (1 for NFT)
        [], // multiSigners
        tokenProgramId, // ✅ Use the detected program ID
      );
      transaction.add(approveIx);

      // Add blockhash
      const blockHash = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockHash.blockhash;
      transaction.feePayer = seller;

      // Serialize transaction
      const serializedTx = transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      });
      const txBase64 = serializedTx.toString("base64");

      return {
        transaction: txBase64,
        message: `Approval transaction created. Seller must sign to delegate NFT transfer authority to buyer.`,
      };
    } catch (error) {
      console.error("Error creating approval transaction:", error);
      throw new Error("Failed to create approval transaction");
    }
  }

  /**
   * Create a buy transaction for an NFT
   * Transfers SOL from buyer to seller and NFT from seller to buyer
   */
  public async createBuyTransaction(
    listingId: string,
    buyerAddress: string,
  ): Promise<{ transaction: string; message: string }> {
    // Get listing details
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { nft: true },
    });

    if (!listing || !listing.isActive) {
      throw new Error("Listing not found or inactive");
    }

    const connection = getConnection();
    const buyer = new PublicKey(buyerAddress);
    const seller = new PublicKey(listing.seller);
    const nftMint = new PublicKey(listing.nft.mintAddress);

    // Price in lamports
    const priceInLamports = Math.round(listing.price * LAMPORTS_PER_SOL);

    // ⚠️ CRITICAL FIX: Detect which program owns the NFT mint
    // It could be Token Program (Tokenkeg) or Token-2022 (Tokenz)
    let tokenProgramId = TOKEN_PROGRAM_ID;
    try {
      const mintAccountInfo = await connection.getAccountInfo(nftMint);
      if (mintAccountInfo) {
        tokenProgramId = mintAccountInfo.owner;
        console.log(
          `✅ NFT Mint program detected: ${tokenProgramId.toBase58()}`,
        );
      }
    } catch (error) {
      console.warn(
        `⚠️ Could not fetch mint account info, using default TOKEN_PROGRAM_ID`,
      );
    }

    // Create transaction
    const transaction = new Transaction();

    // Instruction 1: Transfer SOL from buyer to seller
    const transferSolIx = SystemProgram.transfer({
      fromPubkey: buyer,
      toPubkey: seller,
      lamports: priceInLamports,
    });
    transaction.add(transferSolIx);

    // Instruction 2 & 3: Create buyer's ATA and transfer NFT
    try {
      const sellerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        seller,
        false,
        tokenProgramId, // ✅ Pass the detected program ID
      );
      const buyerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        buyer,
        false,
        tokenProgramId, // ✅ Pass the detected program ID
      );

      // 🔍 DEBUG: Log all addresses for verification
      console.log(`\n📋 DEBUG Buy Transaction Addresses:`);
      console.log(`   Mint: ${nftMint.toBase58()}`);
      console.log(`   Seller: ${seller.toBase58()}`);
      console.log(`   Buyer: ${buyer.toBase58()}`);
      console.log(`   TokenProgramId: ${tokenProgramId.toBase58()}`);
      console.log(`   Seller ATA: ${sellerTokenAccount.toBase58()}`);
      console.log(`   Buyer ATA: ${buyerTokenAccount.toBase58()}`);

      // Check seller's token account balance
      try {
        const sellerAtaInfo =
          await connection.getAccountInfo(sellerTokenAccount);
        if (sellerAtaInfo) {
          console.log(
            `   ✅ Seller ATA exists, owner: ${sellerAtaInfo.owner.toBase58()}`,
          );
          console.log(`      Balance: ${sellerAtaInfo.lamports} lamports`);
        } else {
          console.log(`   ❌ Seller ATA does NOT exist at calculated address!`);
        }
      } catch (e) {
        console.log(`   ⚠️ Could not check seller ATA: ${e}`);
      }

      // Check if buyer ATA exists
      let buyerAtaExists = false;
      try {
        const buyerAtaInfo = await connection.getAccountInfo(buyerTokenAccount);
        if (buyerAtaInfo) {
          buyerAtaExists = true;
          console.log(`   ✅ Buyer ATA already exists.`);
        } else {
          console.log(`   ❌ Buyer ATA does NOT exist. Needs creation.`);
        }
      } catch (e) {
        console.log(`   ⚠️ Could not check buyer ATA: ${e}`);
      }

      // Instruction 2: Create buyer's ATA if it doesn't exist
      if (!buyerAtaExists) {
        const createBuyerAtaIx = createAssociatedTokenAccountInstruction(
          buyer, // payer
          buyerTokenAccount, // associated token account address
          buyer, // owner
          nftMint, // mint
          tokenProgramId, // ✅ The program that owns this mint
          ASSOCIATED_TOKEN_PROGRAM_ID, // ✅ The ATA program
        );
        transaction.add(createBuyerAtaIx);
      }

      // Instruction 3: Transfer NFT from seller to buyer
      // Seller must sign this transaction to authorize the transfer
      // Only add transfer if buyer and seller ATA are different (prevent self-trade 0xc error)
      if (!sellerTokenAccount.equals(buyerTokenAccount)) {
        const transferNftIx = createTransferInstruction(
          sellerTokenAccount, // source (seller's token account)
          buyerTokenAccount, // destination (buyer's ATA)
          seller, // authority (seller owns the NFT)
          1n, // amount (BigInt for NFT)
          [], // multiSigners
          tokenProgramId, // ✅ Use the detected program ID
        );
        transaction.add(transferNftIx);
      } else {
        console.log(
          `   ⚠️ Skipping NFT transfer because buyer and seller are the same account.`,
        );
      }
    } catch (error) {
      console.error("Error creating NFT transfer instruction:", error);
      throw new Error("Failed to create NFT transfer instruction");
    }

    // Add a blockhash (required for serialization)
    // Frontend will REPLACE this with fresh blockhash before signing
    const blockHash = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockHash.blockhash;
    transaction.feePayer = buyer;

    // ⚠️ REQUIRES 2 SIGNATURES:
    // 1. Buyer: pays fees (feePayer) + creates ATA
    // 2. Seller: authorizes NFT transfer (authority on token account)

    // Serialize transaction
    const serializedTx = transaction.serialize({
      requireAllSignatures: false, // Both will sign
      verifySignatures: false,
    });
    const txBase64 = serializedTx.toString("base64");

    return {
      transaction: txBase64,
      message: `⚠️ Requires 2 signatures: Buyer (fee payer) + Seller (authorize transfer). Total: ${listing.price} SOL`,
    };
  }

  /**
   * Create a list NFT transaction
   * NOTE: On Solana, listing is tracked off-chain.
   * This returns success after storing in database.
   */
  public async createListTransaction(
    nftMintAddress: string,
    sellerAddress: string,
    price: number,
  ): Promise<{ success: boolean; message: string; listingId: string }> {
    const nft = await this.prisma.nFT.findUnique({
      where: { mintAddress: nftMintAddress },
    });

    if (!nft) {
      throw new Error("NFT not found");
    }

    // Verify seller owns the NFT
    if (nft.owner !== sellerAddress) {
      throw new Error("You do not own this NFT");
    }

    // Check if already listed
    const existingListing = await this.prisma.listing.findFirst({
      where: {
        nft: { mintAddress: nftMintAddress },
        isActive: true,
      },
    });

    if (existingListing) {
      throw new Error("NFT is already listed for sale");
    }

    // Create listing
    const listing = await this.prisma.listing.create({
      data: {
        nftId: nft.id,
        seller: sellerAddress,
        price,
        isActive: true,
      },
    });

    return {
      success: true,
      message: `NFT listed for ${price} SOL`,
      listingId: listing.id,
    };
  }

  /**
   * Confirm a purchase after transaction is signed and sent
   */
  public async confirmPurchase(
    listingId: string,
    buyerAddress: string,
    transactionHash: string,
  ): Promise<{ success: boolean; message: string }> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { nft: true },
    });

    if (!listing) {
      throw new Error("Listing not found");
    }

    // Update listing as sold
    await this.prisma.listing.update({
      where: { id: listingId },
      data: { isActive: false },
    });

    // Update NFT owner
    await this.prisma.nFT.update({
      where: { id: listing.nftId },
      data: { owner: buyerAddress },
    });

    // Record transfer
    await this.prisma.transfer.create({
      data: {
        nftId: listing.nftId,
        from: listing.seller,
        to: buyerAddress,
        transactionHash,
      },
    });

    // Record purchase
    await this.prisma.purchase.create({
      data: {
        listingId,
        buyer: buyerAddress,
        price: listing.price,
        transactionHash,
      },
    });

    return {
      success: true,
      message: `Purchase confirmed! NFT transferred to ${buyerAddress}`,
    };
  }

  /**
   * completePurchase: Wrapper method that combines verification + confirmation
   * This is called by the controller after validating inputs with Zod
   *
   * ⚠️ SECURITY: This is INCOMPLETE - TX verification not fully implemented
   * See Critical Improvement #3 in /reenginer/CRITICAL_IMPROVEMENTS.md
   */
  public async completePurchase(
    listingId: string,
    buyer: string,
    transactionHash: string,
  ) {
    try {
      // First, fetch listing details (needed for verification)
      const listing = await this.prisma.listing.findUnique({
        where: { id: listingId },
        include: { nft: true },
      });

      if (!listing) {
        throw new Error("Listing not found");
      }

      if (!listing.isActive) {
        throw new Error("Listing is no longer active");
      }

      //STEP 2: Verify transaction on-chain
      console.log(`\n🔐 Verifying transaction on-chain: ${transactionHash}`);
      const transferInfo = await verifyTransaction(
        getConnection(),
        transactionHash,
        buyer,
        listing.seller,
        Math.floor(listing.price * 1_000_000_000), // Convert SOL to lamports
      );

      // Step 3: Create purchase record
      const purchase = await this.prisma.purchase.create({
        data: {
          listingId,
          buyer,
          price: listing.price,
          transactionHash, // ✅ Now we know it's real
        },
      });

      // Step 4: Deactivate listing
      await this.prisma.listing.update({
        where: { id: listingId },
        data: { isActive: false },
      });

      // Step 5: Update NFT owner
      await this.prisma.nFT.update({
        where: { id: listing.nftId },
        data: { owner: buyer },
      });

      // Step 6: Record transfer in history
      await this.prisma.transfer.create({
        data: {
          nftId: listing.nftId,
          from: listing.seller,
          to: buyer,
          transactionHash,
        },
      });

      console.log(`✅ Purchase completed successfully`);
      console.log(`   NFT transferred to: ${buyer}`);

      return {
        purchaseId: purchase.id,
        buyer,
        nftMint: listing.nft.mintAddress,
        price: listing.price,
        transactionHash,
      };
    } catch (error: any) {
      console.error(`❌ Purchase failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Cancel a listing
   */
  public async cancelListing(
    listingId: string,
    ownerAddress: string,
  ): Promise<{ success: boolean; message: string }> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
    });

    if (!listing) {
      throw new Error("Listing not found");
    }

    if (listing.seller !== ownerAddress) {
      throw new Error("You can only cancel your own listings");
    }

    await this.prisma.listing.update({
      where: { id: listingId },
      data: { isActive: false },
    });

    return {
      success: true,
      message: "Listing cancelled",
    };
  }
}
