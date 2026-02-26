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

  // Try to initialize Metaplex with keypair for minting
  try {
    const keypairPath = path.join(
      __dirname,
      "../../.keypairs/mint-authority.json",
    );

    if (!fs.existsSync(path.dirname(keypairPath))) {
      fs.mkdirSync(path.dirname(keypairPath), { recursive: true });
    }

    if (fs.existsSync(keypairPath)) {
      const keypairData = JSON.parse(fs.readFileSync(keypairPath, "utf-8"));
      mintKeypair = Keypair.fromSecretKey(new Uint8Array(keypairData));
      console.log("🔑 Mint keypair loaded");
    } else {
      mintKeypair = Keypair.generate();
      fs.writeFileSync(
        keypairPath,
        JSON.stringify(Array.from(mintKeypair.secretKey)),
      );
      console.log("⚠️  New mint keypair created!");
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

export function getMintKeypair(): Keypair | null {
  return mintKeypair;
}

export async function getMintAuthorityBalance(): Promise<number> {
  if (!mintKeypair) {
    return 0;
  }
  const balance = await connection.getBalance(mintKeypair.publicKey);
  return balance / 1_000_000_000; // Convert to SOL
}
