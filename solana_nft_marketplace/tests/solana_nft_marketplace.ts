import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaNftMarketplace } from "../target/types/solana_nft_marketplace";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import {
  getAssociatedTokenAddress,
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { expect } from "chai";

describe("solana_nft_marketplace", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace
    .SolanaNftMarketplace as Program<SolanaNftMarketplace>;
  const payer = (
    provider.wallet as anchor.Wallet & { payer: anchor.web3.Keypair }
  ).payer;
  const treasury = provider.wallet.publicKey;

  // 1. Define variables at the outer scope so all tests can see them
  let listingPda: PublicKey;
  let nftMint: PublicKey;
  let seller: PublicKey;
  let sellerTokenAccount: PublicKey;
  let buyerTokenAccount: PublicKey;
  let marketplacePda: PublicKey;

  function expectAnchorError(error: unknown, expectedMessage: string) {
    const anchorError = error as {
      error?: {
        errorMessage?: string;
      };
      message?: string;
    };

    expect(anchorError.error?.errorMessage ?? anchorError.message).to.contain(
      expectedMessage,
    );
  }

  it("Initializes marketplace successfully", async () => {
    [marketplacePda] = PublicKey.findProgramAddressSync(
      [Buffer.from("marketplace")],
      program.programId,
    );

    await program.methods
      .initializeMarketplace(200, treasury)
      .accountsPartial({
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const marketplaceAccount = await program.account.marketplace.fetch(
      marketplacePda,
    );
    expect(marketplaceAccount.feeBasisPoints).to.equal(200);
    expect(marketplaceAccount.treasury.toBase58()).to.equal(
      treasury.toBase58(),
    );
  });

  it("Fails when initializing marketplace twice", async () => {
    try {
      await program.methods
        .initializeMarketplace(150, treasury)
        .accountsPartial({
          authority: provider.wallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      expect.fail("Expected duplicate initialize to fail");
    } catch (error) {
      expectAnchorError(error, "0x0"); // 0x0 is custom program error for: already in use
    }
  });

  it("Sets up a real NFT mint", async () => {
    // 1. Create the Mint (The token "identity" on the blockchain)
    nftMint = await createMint(
      provider.connection,
      payer, // Payer of the transaction
      provider.wallet.publicKey, // Mint Authority
      null, // Freeze Authority
      0, // Decimals (0 for NFTs)
    );

    // 2. Create the Seller's Token Account (To hold the NFT)
    const tokenAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      nftMint,
      provider.wallet.publicKey,
    );
    sellerTokenAccount = tokenAccount.address;

    // 3. Mint 1 token to the seller
    await mintTo(
      provider.connection,
      payer,
      nftMint,
      sellerTokenAccount,
      provider.wallet.publicKey,
      1,
    );
  });

  it("Fails when listing price is zero", async () => {
    const zeroPriceMint = await createMint(
      provider.connection,
      payer,
      provider.wallet.publicKey,
      null,
      0,
    );

    const zeroPriceAta = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      zeroPriceMint,
      provider.wallet.publicKey,
    );

    await mintTo(
      provider.connection,
      payer,
      zeroPriceMint,
      zeroPriceAta.address,
      provider.wallet.publicKey,
      1,
    );

    try {
      await program.methods
        .listNft(new anchor.BN(0))
        .accountsPartial({
          seller: provider.wallet.publicKey,
          nftMint: zeroPriceMint,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      expect.fail("Expected zero-price listing to fail");
    } catch (error) {
      expectAnchorError(error, "Price must be greater than 0");
    }
  });

  it("Lists an NFT successfully!", async () => {
    seller = provider.wallet.publicKey;
    // REMOVE: nftMint = anchor.web3.Keypair.generate().publicKey;
    const price = new anchor.BN(1000);

    // Derive PDA using the *existing* nftMint
    [listingPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("listing"), seller.toBuffer(), nftMint.toBuffer()],
      program.programId,
    );

    // Use the *existing* sellerTokenAccount (already created in the setup test)
    // Note: You might need to make 'sellerTokenAccount' accessible globally if not already

    await program.methods
      .listNft(price)
      .accountsPartial({
        seller: seller,
        nftMint: nftMint, // This is now the real, initialized mint!
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const listingAccount = await program.account.listing.fetch(listingPda);
    expect(listingAccount.price.toNumber()).to.equal(1000);
  });

  it("Buys an NFT successfully!", async () => {
    const buyer = anchor.web3.Keypair.generate();

    // Calculate buyer's token account
    buyerTokenAccount = await getAssociatedTokenAddress(
      nftMint,
      buyer.publicKey,
    );

    // Fund the buyer
    await provider.connection.requestAirdrop(
      buyer.publicKey,
      2 * anchor.web3.LAMPORTS_PER_SOL,
    );
    await new Promise((resolve) => setTimeout(resolve, 1000));

    await program.methods
      .buyNft()
      .accountsPartial({
        seller: seller,
        buyer: buyer.publicKey,
        nftMint: nftMint,
        buyerTokenAccount: buyerTokenAccount,
        treasury: treasury,
        systemProgram: SystemProgram.programId,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();

    try {
      const listingAccount = await program.account.listing.fetch(listingPda);
      expect.fail("Expected listing account to be closed");
    } catch (e) {
      expect((e as Error).message).to.contain("Account does not exist");
    }
  });

  it("Cancels a listing successfully", async () => {
    const cancelMint = await createMint(
      provider.connection,
      payer,
      provider.wallet.publicKey,
      null,
      0,
    );

    const cancelTokenAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      cancelMint,
      provider.wallet.publicKey,
    );

    await mintTo(
      provider.connection,
      payer,
      cancelMint,
      cancelTokenAccount.address,
      provider.wallet.publicKey,
      1,
    );

    const [cancelListingPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("listing"),
        provider.wallet.publicKey.toBuffer(),
        cancelMint.toBuffer(),
      ],
      program.programId,
    );

    await program.methods
      .listNft(new anchor.BN(777))
      .accountsPartial({
        seller: provider.wallet.publicKey,
        nftMint: cancelMint,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    await program.methods
      .cancelListing()
      .accountsPartial({
        seller: provider.wallet.publicKey,
        nftMint: cancelMint,
      })
      .rpc();

    try {
      await program.account.listing.fetch(cancelListingPda);
      expect.fail("Expected listing account to be closed");
    } catch (e) {
      expect((e as Error).message).to.contain("Account does not exist");
    }
  });

  it("Fails to cancel listing by non-lister", async () => {
    const mint = await createMint(
      provider.connection,
      payer,
      provider.wallet.publicKey,
      null,
      0,
    );

    const sellerAta = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      mint,
      provider.wallet.publicKey,
    );

    await mintTo(
      provider.connection,
      payer,
      mint,
      sellerAta.address,
      provider.wallet.publicKey,
      1,
    );

    const [targetListingPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("listing"),
        provider.wallet.publicKey.toBuffer(),
        mint.toBuffer(),
      ],
      program.programId,
    );

    await program.methods
      .listNft(new anchor.BN(321))
      .accountsPartial({
        seller: provider.wallet.publicKey,
        nftMint: mint,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const attacker = anchor.web3.Keypair.generate();
    await provider.connection.requestAirdrop(
      attacker.publicKey,
      1 * anchor.web3.LAMPORTS_PER_SOL,
    );
    await new Promise((resolve) => setTimeout(resolve, 1000));

    try {
      await program.methods
        .cancelListing()
        .accountsPartial({
          listing: targetListingPda,
          seller: attacker.publicKey,
          nftMint: mint,
        })
        .signers([attacker])
        .rpc();
      expect.fail("Expected unauthorized cancel to fail");
    } catch (error) {
      // The client derives the attacker's PDA for this listing, which isn't initialized
      expectAnchorError(error, "already initialized");
    }
  });

  it("Fails when buying an inactive listing", async () => {
    const secondBuyer = anchor.web3.Keypair.generate();
    buyerTokenAccount = await getAssociatedTokenAddress(
      nftMint,
      secondBuyer.publicKey,
    );

    await provider.connection.requestAirdrop(
      secondBuyer.publicKey,
      2 * anchor.web3.LAMPORTS_PER_SOL,
    );
    await new Promise((resolve) => setTimeout(resolve, 1000));

    try {
      await program.methods
        .buyNft()
        .accountsPartial({
          seller: seller,
          buyer: secondBuyer.publicKey,
          nftMint: nftMint,
          buyerTokenAccount: buyerTokenAccount,
          treasury: treasury,
          systemProgram: SystemProgram.programId,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
          associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        })
        .signers([secondBuyer])
        .rpc();
      expect.fail("Expected buy on inactive listing to fail");
    } catch (error) {
      // The account was deleted in the prior successfully bought case
      expectAnchorError(error, "already initialized");
    }
  });
});
