import { Connection, PublicKey, Keypair, clusterApiUrl } from "@solana/web3.js";
import { Metaplex, keypairIdentity } from "@metaplex-foundation/js";
import fs from "fs";
import path from "path";

let connection: Connection;
let metaplex: Metaplex;
let mintKeypair: Keypair | null = null;
let testKeypairs: Map<string, Keypair> = new Map(); // Store test keypairs by address

export function initializeSolana(): {
  connection: Connection;
  metaplex: Metaplex;
} {
  const rpcUrl = process.env.SOLANA_RPC_URL || "http://127.0.0.1:8899";
  const network = process.env.SOLANA_NETWORK || "devnet";

  connection = new Connection(rpcUrl, "confirmed");
  console.log(`🔗 Solana connection established: ${rpcUrl}`);

  // Try to initialize Metaplex with test keypairs
  try {
    // Try to load both test keypairs (user1 and user2)
    const projectRoot = process.cwd();
    const user1KeypairPath = path.join(projectRoot, "../user1-keypair.json");
    const user2KeypairPath = path.join(projectRoot, "../user2-keypair.json");

    console.log(`📂 Looking for keypairs at:`);
    console.log(`   ${user1KeypairPath}`);
    console.log(`   ${user2KeypairPath}`);

    let keypairLoaded = false;

    // Load user1 keypair
    if (fs.existsSync(user1KeypairPath)) {
      try {
        const keypairData = JSON.parse(
          fs.readFileSync(user1KeypairPath, "utf-8"),
        );
        const user1Keypair = Keypair.fromSecretKey(new Uint8Array(keypairData));
        testKeypairs.set(user1Keypair.publicKey.toString(), user1Keypair);
        console.log(
          `✅ Loaded user1 keypair: ${user1Keypair.publicKey.toString()}`,
        );
        if (!mintKeypair) {
          mintKeypair = user1Keypair; // Use user1 as default
        }
        keypairLoaded = true;
      } catch (error) {
        console.warn("⚠️  Failed to parse user1 keypair:", error);
      }
    } else {
      console.log(`❌ user1-keypair.json not found at ${user1KeypairPath}`);
    }

    // Load user2 keypair
    if (fs.existsSync(user2KeypairPath)) {
      try {
        const keypairData = JSON.parse(
          fs.readFileSync(user2KeypairPath, "utf-8"),
        );
        const user2Keypair = Keypair.fromSecretKey(new Uint8Array(keypairData));
        testKeypairs.set(user2Keypair.publicKey.toString(), user2Keypair);
        console.log(
          `✅ Loaded user2 keypair: ${user2Keypair.publicKey.toString()}`,
        );
        if (!mintKeypair) {
          mintKeypair = user2Keypair; // Use user2 as default if user1 failed
        }
        keypairLoaded = true;
      } catch (error) {
        console.warn("⚠️  Failed to parse user2 keypair:", error);
      }
    } else {
      console.log(`❌ user2-keypair.json not found at ${user2KeypairPath}`);
    }

    console.log(`📋 Total test keypairs loaded: ${testKeypairs.size}`);

    // Fallback: try to load from Solana CLI config if test keypairs not found
    if (!keypairLoaded) {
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
          keypairLoaded = true;
        } catch (error) {
          console.warn("⚠️  Failed to parse CLI keypair:", error);
        }
      }
    }

    // Final fallback: create new keypair
    if (!keypairLoaded) {
      mintKeypair = Keypair.generate();
      console.log("⚠️  No keypairs found");
      console.log("⚠️  Created new mint keypair!");
      console.log(
        `📍 Fund this address with SOL: ${mintKeypair.publicKey.toString()}`,
      );
    }

    if (mintKeypair) {
      metaplex = Metaplex.make(connection).use(keypairIdentity(mintKeypair));
      console.log("✅ Metaplex initialized for on-chain minting");
    } else {
      throw new Error("Failed to load or create keypair");
    }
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

/**
 * Get a test keypair by public address (e.g., seller's keypair for signing)
 * Used for transaction signing in testing
 */
export function getTestKeypairByAddress(address: string): Keypair | null {
  return testKeypairs.get(address) || null;
}

export async function getMintAuthorityBalance(): Promise<number> {
  if (!mintKeypair) {
    return 0;
  }
  const balance = await connection.getBalance(mintKeypair.publicKey);
  return balance / 1_000_000_000; // Convert to SOL
}
