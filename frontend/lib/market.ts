import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";

// Program ID from backend/internal/indexer/idl.json
export const PROGRAM_ID = new PublicKey(
  "Dn1rNLeSKJqJba5rqRmDKhpJLFt3NUuk3ZCx3FYnTWRS",
);

// Associated Token Program ID (from IDL)
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
);

// Escrow seed constant used by the on-chain program (from IDL)
const ESCROW_SEED_CONST = Uint8Array.from([
  6, 221, 246, 225, 215, 101, 161, 147, 217, 203, 225, 70, 206, 235, 121, 172,
  28, 180, 133, 237, 95, 91, 55, 145, 58, 140, 245, 133, 126, 255, 0, 169,
]);

// Program id referenced in the IDL for escrow derivation
const ESCROW_PROGRAM_ID = new PublicKey([
  140, 151, 37, 143, 78, 36, 137, 241, 187, 61, 16, 41, 20, 142, 13, 131, 11,
  90, 19, 153, 218, 255, 16, 132, 4, 142, 123, 216, 219, 233, 248, 89,
]);

export function deriveMarketplacePDA() {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("marketplace")],
    PROGRAM_ID,
  );
}

export async function getMarketplaceTreasury(connection: Connection) {
  const [marketplacePDA] = deriveMarketplacePDA();
  const accountInfo = await connection.getAccountInfo(
    marketplacePDA,
    "confirmed",
  );

  if (!accountInfo?.data) {
    throw new Error("Marketplace account is not initialized.");
  }

  const data = Buffer.from(accountInfo.data);
  const discriminatorLength = 8;
  const authorityOffset = discriminatorLength;
  const feeBasisPointsOffset = authorityOffset + 32;
  const treasuryOffset = feeBasisPointsOffset + 2;

  if (data.length < treasuryOffset + 32) {
    throw new Error("Marketplace account data is malformed.");
  }

  return new PublicKey(data.subarray(treasuryOffset, treasuryOffset + 32));
}

export async function deriveListingPDA(seller: PublicKey, mint: PublicKey) {
  return await PublicKey.findProgramAddress(
    [Buffer.from("listing"), seller.toBuffer(), mint.toBuffer()],
    PROGRAM_ID,
  );
}

export async function deriveSellerATA(seller: PublicKey, mint: PublicKey) {
  return await PublicKey.findProgramAddress(
    [seller.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
}

export async function deriveEscrowTokenAccount(
  listing: PublicKey,
  mint: PublicKey,
) {
  return await PublicKey.findProgramAddress(
    [listing.toBuffer(), Buffer.from(ESCROW_SEED_CONST), mint.toBuffer()],
    ESCROW_PROGRAM_ID,
  );
}

function u64ToLE(n: number | bigint) {
  let value = BigInt(n);
  const out = new Uint8Array(8);
  const BYTE_MASK = BigInt(255);
  const BYTE_SHIFT = BigInt(8);
  for (let i = 0; i < 8; i += 1) {
    out[i] = Number(value & BYTE_MASK);
    value >>= BYTE_SHIFT;
  }
  return out;
}

// discriminator bytes from IDL
const LIST_NFT_DISCRIM = Uint8Array.from([88, 221, 93, 166, 63, 220, 106, 232]);
const BUY_NFT_DISCRIM = Uint8Array.from([96, 0, 28, 190, 49, 107, 83, 222]);
const CANCEL_LISTING_DISCRIM = Uint8Array.from([
  41, 183, 50, 232, 230, 233, 157, 70,
]);
const INITIALIZE_MARKETPLACE_DISCRIM = Uint8Array.from([
  47, 81, 64, 0, 96, 56, 105, 7,
]);

export async function buildInitializeMarketplaceTransaction({
  authority,
  treasury,
  feeBasisPoints,
}: {
  authority: PublicKey;
  treasury: PublicKey;
  feeBasisPoints: number;
}) {
  const [marketplacePDA] = deriveMarketplacePDA();
  const feeBytes = new Uint8Array(2);
  new DataView(feeBytes.buffer).setUint16(0, feeBasisPoints, true);

  const data = Buffer.concat([
    Buffer.from(INITIALIZE_MARKETPLACE_DISCRIM),
    Buffer.from(feeBytes),
    Buffer.from(treasury.toBuffer()),
  ]);

  const keys = [
    { pubkey: marketplacePDA, isSigner: false, isWritable: true },
    { pubkey: authority, isSigner: true, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ];

  const ix = new TransactionInstruction({ keys, programId: PROGRAM_ID, data });
  const tx = new Transaction().add(ix);
  return { tx, marketplacePDA };
}

export async function buildListTransaction({
  seller,
  mint,
  priceLamports,
  connection,
}: {
  seller: PublicKey;
  mint: PublicKey;
  priceLamports: number | bigint;
  connection?: Connection;
}) {
  const [listingPDA] = await deriveListingPDA(seller, mint);
  const [sellerATA] = await deriveSellerATA(seller, mint);
  const [escrowATA] = await deriveEscrowTokenAccount(listingPDA, mint);

  const keys = [
    { pubkey: listingPDA, isSigner: false, isWritable: true },
    { pubkey: seller, isSigner: true, isWritable: true },
    { pubkey: mint, isSigner: false, isWritable: false },
    { pubkey: sellerATA, isSigner: false, isWritable: true },
    { pubkey: escrowATA, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
  ];

  const data = Buffer.concat([
    Buffer.from(LIST_NFT_DISCRIM),
    Buffer.from(u64ToLE(priceLamports)),
  ]);

  const ix = new TransactionInstruction({ keys, programId: PROGRAM_ID, data });
  const tx = new Transaction().add(ix);

  // Check if seller ATA exists and is initialized; only create if it doesn't exist
  if (connection) {
    try {
      const ataInfo = await connection.getAccountInfo(sellerATA);
      if (!ataInfo) {
        // ATA account does not exist at all; safe to create
        const createIx = createAssociatedTokenAccountInstruction(
          seller, // payer
          sellerATA, // associatedToken
          seller, // owner
          mint, // mint
        );
        const txWithCreate = new Transaction().add(createIx).add(ix);
        return { tx: txWithCreate, listingPDA, sellerATA, escrowATA };
      }
      // ATA exists already; do not try to create it again
    } catch (err) {
      console.warn("Could not check seller ATA status:", err);
    }
  }

  return { tx, listingPDA, sellerATA, escrowATA };
}

export async function buildBuyTransaction({
  buyer,
  seller,
  mint,
  connection,
  treasury,
}: {
  buyer: PublicKey;
  seller: PublicKey;
  mint: PublicKey;
  connection: Connection;
  treasury?: PublicKey;
}) {
  const [listingPDA] = await deriveListingPDA(seller, mint);
  const [buyerATA] = await deriveSellerATA(buyer, mint);
  const [escrowATA] = await deriveEscrowTokenAccount(listingPDA, mint);
  const [marketplacePDA] = deriveMarketplacePDA();
  const treasuryAccount =
    treasury ?? (await getMarketplaceTreasury(connection));

  const keys = [
    { pubkey: listingPDA, isSigner: false, isWritable: true },
    { pubkey: seller, isSigner: false, isWritable: true },
    { pubkey: buyer, isSigner: true, isWritable: true },
    { pubkey: marketplacePDA, isSigner: false, isWritable: false },
    { pubkey: treasuryAccount, isSigner: false, isWritable: true },
    { pubkey: mint, isSigner: false, isWritable: false },
    { pubkey: escrowATA, isSigner: false, isWritable: true },
    { pubkey: buyerATA, isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
  ];

  const data = Buffer.from(BUY_NFT_DISCRIM);
  const ix = new TransactionInstruction({ keys, programId: PROGRAM_ID, data });
  const tx = new Transaction().add(ix);
  return {
    tx,
    listingPDA,
    buyerATA,
    escrowATA,
    marketplacePDA,
    treasury: treasuryAccount,
  };
}

export async function buildCancelTransaction({
  seller,
  mint,
}: {
  seller: PublicKey;
  mint: PublicKey;
}) {
  const [listingPDA] = await deriveListingPDA(seller, mint);
  const [sellerATA] = await deriveSellerATA(seller, mint);
  const [escrowATA] = await deriveEscrowTokenAccount(listingPDA, mint);

  const keys = [
    { pubkey: listingPDA, isSigner: false, isWritable: true },
    { pubkey: seller, isSigner: true, isWritable: true },
    { pubkey: mint, isSigner: false, isWritable: false },
    { pubkey: sellerATA, isSigner: false, isWritable: true },
    { pubkey: escrowATA, isSigner: false, isWritable: true },
    { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
  ];

  const data = Buffer.from(CANCEL_LISTING_DISCRIM);
  const ix = new TransactionInstruction({ keys, programId: PROGRAM_ID, data });
  const tx = new Transaction().add(ix);
  return { tx, listingPDA, sellerATA, escrowATA };
}

export default {};
