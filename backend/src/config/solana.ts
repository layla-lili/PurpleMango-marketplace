import { Connection, PublicKey, Keypair, clusterApiUrl } from "@solana/web3.js";
import { Metaplex, keypairIdentity } from "@metaplex-foundation/js";
import fs from "fs";
import path from "path";

let connection: Connection;
let metaplex: Metaplex;
let mintKeypair: Keypair | null = null;

export function initializeSolana(): {
  connection: Connection;
  metaplex: Metaplex;
} {
  const rpcUrl = process.env.SOLANA_RPC_URL || "http://127.0.0.1:8899";
  const network = process.env.SOLANA_NETWORK || "devnet";

  connection = new Connection(rpcUrl, "confirmed");
  console.log(`🔗 Solana connection established: ${rpcUrl}`);

  // Try to initialize Metaplex with Solana CLI keypair
  try {
    // First, try to load the Solana CLI keypair (funded with devnet SOL)
    const homeDir = process.env.HOME || process.env.USERPROFILE || "";
    const cliKeypairPath = path.join(homeDir, ".config/solana/id.json");

    if (fs.existsSync(cliKeypairPath)) {
      try {
        const keypairData = JSON.parse(
          fs.readFileSync(cliKeypairPath, "utf-8"),
        );
        mintKeypair = Keypair.fromSecretKey(new Uint8Array(keypairData));
        console.log("🔑 Mint keypair loaded from Solana CLI config");
        console.log(`📍 Address: ${mintKeypair.publicKey.toString()}`);
      } catch (error) {
        console.warn(
          "⚠️  Failed to parse CLI keypair, creating new one:",
          error,
        );
        mintKeypair = Keypair.generate();
      }
    } else {
      // Fallback: create new keypair if CLI keypair doesn't exist
      mintKeypair = Keypair.generate();
      console.log(
        "⚠️  Solana CLI keypair not found at ~/.config/solana/id.json",
      );
      console.log("⚠️  Created new mint keypair!");
      console.log(
        `📍 Fund this address with SOL: ${mintKeypair.publicKey.toString()}`,
      );
    }

    metaplex = Metaplex.make(connection).use(keypairIdentity(mintKeypair));
    console.log("✅ Metaplex initialized for on-chain minting");
  } catch (error) {
    console.warn("⚠️  Could not initialize Metaplex:", error);
    console.log(
      "📦 Using temporary minting only. Fund keypair to enable on-chain minting.",
    );
    metaplex = Metaplex.make(connection);
  }

  return { connection, metaplex };
}

export function getConnection(): Connection {
  if (!connection) {
    throw new Error("Solana connection not initialized");
  }
  return connection;
}

export function getMetaplex(): Metaplex {
  if (!metaplex) {
    throw new Error("Metaplex not initialized");
  }
  return metaplex;
}

export function getMintKeypair(): Keypair {
  if (!mintKeypair) {
    throw new Error("Mint keypair not initialized");
  }
  return mintKeypair;
}

export async function getMintAuthorityBalance(): Promise<number> {
  if (!mintKeypair) {
    return 0;
  }
  const balance = await connection.getBalance(mintKeypair.publicKey);
  return balance / 1_000_000_000; // Convert to SOL
}
