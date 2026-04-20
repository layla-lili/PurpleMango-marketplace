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
  getAccount,
  createTransferCheckedInstruction,
} from "@solana/spl-token";
import {
  getConnection,
  getMintKeypair,
  getTestKeypairByAddress,
} from "../config/solana";
import { verifyTransaction } from "../utils/tx-verification";
import { getDatabase } from "../config/database";

export class TransactionService {
  private prisma = getDatabase();

  /**
   * Create an approval transaction for seller to sign
   * Allows buyer to act as delegate for transferring the NFT
   */
  public async createSellerApprovalTx(
    nftMintAddress: string,
    sellerAddress: string,
    buyerAddress: string,
  ): Promise<{ transaction: string }> {
    const connection = getConnection();
    const seller = new PublicKey(sellerAddress);
    const buyer = new PublicKey(buyerAddress);
    const nftMint = new PublicKey(nftMintAddress);

    try {
      // Detect which token program the NFT is on
      let tokenProgramId = TOKEN_PROGRAM_ID;
      let sellerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        seller,
        false,
        TOKEN_PROGRAM_ID,
      );

      let sellerAtaInfo = await connection.getAccountInfo(sellerTokenAccount);
      if (!sellerAtaInfo) {
        tokenProgramId = TOKEN_2022_PROGRAM_ID;
        sellerTokenAccount = await getAssociatedTokenAddress(
          nftMint,
          seller,
          false,
          TOKEN_2022_PROGRAM_ID,
        );
        sellerAtaInfo = await connection.getAccountInfo(sellerTokenAccount);
      }

      if (!sellerAtaInfo) {
        throw new Error(
          `Seller does not own this NFT on-chain. Mint: ${nftMint.toBase58()}`,
        );
      }

      // Create approval transaction
      const transaction = new Transaction();

      // Add approve instruction: seller approves buyer as delegate for transferring 1 NFT
      const approveIx = createApproveInstruction(
        sellerTokenAccount, // token account being approved
        buyer, // delegate (approved spender)
        seller, // owner
        1, // amount (1 NFT)
        [],
        tokenProgramId,
      );

      transaction.add(approveIx);

      // Add blockhash
      const blockHash = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockHash.blockhash;
      transaction.feePayer = seller; // Seller pays the fees

      // Serialize for signing
      const txBuffer = transaction.serialize({
        requireAllSignatures: false,
      });

      console.log(
        `✅ Seller approval transaction created for NFT: ${nftMint.toBase58()}`,
      );

      return {
        transaction: txBuffer.toString("base64"),
      };
    } catch (error) {
      console.error("Error creating seller approval transaction:", error);
      throw error;
    }
  }

  /**
   * Pre-approve a buyer to transfer seller's NFT
   * IMPORTANT: Seller must have the NFT in their token account!
   */
  public async preApproveForPurchase(
    nftMintAddress: string,
    sellerAddress: string,
    buyerAddress: string,
  ): Promise<boolean> {
    const connection = getConnection();
    const seller = new PublicKey(sellerAddress);
    const buyer = new PublicKey(buyerAddress);
    const nftMint = new PublicKey(nftMintAddress);

    try {
      // Try to detect which token program the NFT is on
      let tokenProgramId = TOKEN_PROGRAM_ID;
      let sellerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        seller,
        false,
        TOKEN_PROGRAM_ID,
      );

      let sellerAtaInfo = await connection.getAccountInfo(sellerTokenAccount);
      if (!sellerAtaInfo) {
        tokenProgramId = TOKEN_2022_PROGRAM_ID;
        sellerTokenAccount = await getAssociatedTokenAddress(
          nftMint,
          seller,
          false,
          TOKEN_2022_PROGRAM_ID,
        );
        sellerAtaInfo = await connection.getAccountInfo(sellerTokenAccount);
      }

      if (!sellerAtaInfo) {
        throw new Error(
          `❌ SELLER DOES NOT OWN THIS NFT ON-CHAIN!\nSeller Token Account: ${sellerTokenAccount.toBase58()}\nMint: ${nftMint.toBase58()}\n\nThe seller must first mint or receive this NFT before it can be listed.`,
        );
      }

      // Note: The approval instruction requires the seller's signature, not the backend keypair
      // So we can't do this automatically. The seller must sign it.
      console.log(
        `⚠️  Pre-approval requires seller signature. Skipping automatic approval.`,
      );
      return false;
    } catch (error) {
      if (error instanceof Error) {
        console.error(`Pre-approval check failed: ${error.message}`);
        throw error; // Re-throw to fail the purchase
      }
      return false;
    }
  }

  /**
   * Create a buy transaction for an NFT
   * Transfers SOL from buyer to seller and NFT from seller to buyer
   * For testing: If backend has seller's keypair, it will sign the transaction
   */
  public async createBuyTransaction(
    listingId: string,
    buyerAddress: string,
  ): Promise<{
    transaction: string;
    message: string;
    requiresSellerSignature: boolean;
  }> {
    // Get listing details
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { nft: true },
    });

    if (!listing || !listing.isActive) {
      throw new Error("Listing not found or inactive");
    }

    // Check if NFT is temporary - cannot be purchased
    if (listing.nft.isTemporary) {
      throw new Error(
        `❌ This NFT is not yet minted on-chain. Temporary NFTs cannot be purchased. Mint: ${listing.nft.mintAddress}`,
      );
    }

    const connection = getConnection();

    // Validate addresses before constructing PublicKey objects
    let buyer: PublicKey;
    let seller: PublicKey;
    let nftMint: PublicKey;

    try {
      buyer = new PublicKey(buyerAddress);
      seller = new PublicKey(listing.seller);
      nftMint = new PublicKey(listing.nft.mintAddress);
    } catch (error) {
      console.error("❌ Invalid Solana address in buy transaction:", error);
      throw new Error(
        `Invalid address format in listing. Seller: ${listing.seller}, Mint: ${listing.nft.mintAddress}`,
      );
    }

    // Prevent self-purchases
    if (buyer.equals(seller)) {
      throw new Error("Cannot purchase your own NFT");
    }

    // Price in lamports
    const priceInLamports = Math.round(listing.price * LAMPORTS_PER_SOL);

    // Detect which token program the NFT is on
    // Try standard TOKEN_PROGRAM_ID first
    let tokenProgramId = TOKEN_PROGRAM_ID;
    let sellerTokenAccount = await getAssociatedTokenAddress(
      nftMint,
      seller,
      false,
      TOKEN_PROGRAM_ID,
    );

    // Check if seller's ATA exists and which program it's on
    let sellerAtaInfo = await connection.getAccountInfo(sellerTokenAccount);
    if (!sellerAtaInfo) {
      // Try TOKEN_2022_PROGRAM_ID if standard one doesn't exist
      tokenProgramId = TOKEN_2022_PROGRAM_ID;
      sellerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        seller,
        false,
        TOKEN_2022_PROGRAM_ID,
      );
      sellerAtaInfo = await connection.getAccountInfo(sellerTokenAccount);
    }

    if (!sellerAtaInfo) {
      throw new Error(
        `❌ Seller's token account for this NFT does not exist on-chain. The seller must own the NFT to sell it. Mint: ${nftMint.toBase58()}. Please ensure the NFT is minted on-chain before listing it for sale.`,
      );
    }

    console.log(
      `✅ Detected token program: ${tokenProgramId.equals(TOKEN_PROGRAM_ID) ? "TOKEN_PROGRAM" : "TOKEN_2022_PROGRAM"}`,
    );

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
      const buyerTokenAccount = await getAssociatedTokenAddress(
        nftMint,
        buyer,
        false,
        tokenProgramId, // Use detected program
      );

      // 🔍 DEBUG: Log all addresses for verification
      console.log(`\n📋 DEBUG Buy Transaction Addresses:`);
      console.log(`   Mint: ${nftMint.toBase58()}`);
      console.log(`   Seller: ${seller.toBase58()}`);
      console.log(`   Buyer: ${buyer.toBase58()}`);
      console.log(`   TokenProgramId: ${tokenProgramId.toBase58()}`);
      console.log(`   Seller ATA: ${sellerTokenAccount.toBase58()}`);
      console.log(`   Buyer ATA: ${buyerTokenAccount.toBase58()}`);

      // Check seller's token account balance using getAccount (properly deserializes)
      try {
        const sellerAccount = await getAccount(
          connection,
          sellerTokenAccount,
          "confirmed",
          tokenProgramId, // Essential: pass the specific program ID
        );

        console.log(
          `   ✅ Seller ATA verified. Token Balance: ${sellerAccount.amount}`,
        );

        if (sellerAccount.amount < 1n) {
          throw new Error(
            `Seller has 0 balance for this NFT. Token account exists but contains no NFTs. Mint: ${nftMint.toBase58()}`,
          );
        }
      } catch (e) {
        console.error(`   ❌ Seller ATA check failed:`, e);
        throw new Error(
          `Could not verify seller's NFT ownership: ${e instanceof Error ? e.message : String(e)}`,
        );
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
          tokenProgramId, // token program ID (use detected program)
          ASSOCIATED_TOKEN_PROGRAM_ID, // associated token program ID (REQUIRED!)
        );
        transaction.add(createBuyerAtaIx);
      }

      // Instruction 3: Transfer NFT from seller to buyer
      // Use seller as authority (seller's account must sign)
      const transferNftIx = createTransferCheckedInstruction(
        sellerTokenAccount, // source (seller's token account)
        nftMint, // MINT ADDRESS (Required for 'Checked')
        buyerTokenAccount, // destination (buyer's ATA)
        seller, // authority (SELLER - they own the NFT and must sign)
        1n, // amount (BigInt for NFT)
        0, // decimals (NFTs always have 0)
        [], // multiSigners
        tokenProgramId, // use detected token program
      );
      transaction.add(transferNftIx);
    } catch (error) {
      console.error("Error creating NFT transfer instruction:", error);
      throw new Error("Failed to create NFT transfer instruction");
    }

    // Add a blockhash (required for serialization)
    // Frontend will get fresh blockhash before signing
    const blockHash = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockHash.blockhash;
    transaction.feePayer = buyer;

    // For testing: Try to get seller's keypair from test wallets and sign as seller
    let requiresSellerSignature = true;
    const sellerKeypair = getTestKeypairByAddress(seller.toBase58());

    if (sellerKeypair) {
      console.log(
        `🔑 Found seller's keypair! Signing as seller (${seller.toBase58()})...`,
      );
      transaction.sign(sellerKeypair);
      requiresSellerSignature = false;
      console.log("✅ Backend signed transaction as seller");
    } else {
      console.log(`⚠️  Seller's keypair not available (${seller.toBase58()})`);
      console.log("❌ Will require seller's signature");
    }

    // Serialize transaction
    const serializedTx = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });
    const txBase64 = serializedTx.toString("base64");

    return {
      transaction: txBase64,
      message: `Ready to purchase. ${requiresSellerSignature ? "Seller must sign. " : ""}Total: ${listing?.price} SOL`,
      requiresSellerSignature,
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
