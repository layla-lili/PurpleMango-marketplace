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
} from "@solana/spl-token";
import { getConnection } from "../config/solana";
import { verifyTransaction } from "../utils/tx-verification";
import { getDatabase } from "../config/database";

export class TransactionService {
  private prisma = getDatabase();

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

    // Create transaction
    const transaction = new Transaction();

    // Instruction 1: Transfer SOL from buyer to seller
    const transferSolIx = SystemProgram.transfer({
      fromPubkey: buyer,
      toPubkey: seller,
      lamports: priceInLamports,
    });
    transaction.add(transferSolIx);

    // Instruction 2: Transfer NFT from seller to buyer
    try {
      const sellerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        seller,
      );
      const buyerTokenAccount = await getAssociatedTokenAddress(nftMint, buyer);

      const transferNftIx = createTransferInstruction(
        sellerTokenAccount,
        buyerTokenAccount,
        seller, // authority (seller approves the transfer)
        1, // NFT amount (always 1 for NFT)
        [],
        TOKEN_PROGRAM_ID,
      );
      transaction.add(transferNftIx);
    } catch (error) {
      console.error("Error creating NFT transfer instruction:", error);
      throw new Error("Failed to create NFT transfer instruction");
    }

    // Set recent blockhash
    const blockHash = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockHash.blockhash;
    transaction.feePayer = buyer;

    // Serialize transaction
    const serializedTx = transaction.serialize({
      requireAllSignatures: false, // Buyer will sign
      verifySignatures: false,
    });
    const txBase64 = serializedTx.toString("base64");

    return {
      transaction: txBase64,
      message: `Transaction created. Total: ${listing.price} SOL. Please sign with your wallet.`,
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

    try{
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
        Math.floor(listing.price * 1_000_000_000) // Convert SOL to lamports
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
