import type { Connection } from "@solana/web3.js";

// Delay importing heavy native/browser libraries until runtime to avoid
// inflating the dev-server bundle and slowing route compilation.

let TOKEN_METADATA_PROGRAM_ID: any | null = null;

const IPFS_GATEWAY =
  typeof window !== "undefined"
    ? process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs"
    : "https://ipfs.io/ipfs";

const trimNullChars = (value: string) => value.replace(/\0/g, "").trim();

const resolveIpfsUri = (uri: string) =>
  uri.startsWith("ipfs://")
    ? `${IPFS_GATEWAY}/${uri.replace("ipfs://", "")}`
    : uri;

// Cache for metadata to avoid refetching
const metadataCache = new Map<
  string,
  {
    name: string;
    image: string;
    description: string;
    creator: string;
  }
>();

export async function fetchNFTMetadata(
  mint: string,
  connection: Connection,
  walletAddress?: string,
) {
  // Return cached result if available
  if (metadataCache.has(mint)) {
    return metadataCache.get(mint)!;
  }

  try {
    // Dynamic import to avoid bundling these modules at module-evaluation time
    const solana = await import("@solana/web3.js");
    const metaplex = await import("@metaplex-foundation/mpl-token-metadata");

    const { PublicKey } = solana as any;
    const { Metadata } = metaplex as any;

    if (!TOKEN_METADATA_PROGRAM_ID) {
      TOKEN_METADATA_PROGRAM_ID = new PublicKey(
        "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s",
      );
    }

    const mintKey = new PublicKey(mint);
    const [metadataPda] = PublicKey.findProgramAddressSync(
      [
        new TextEncoder().encode("metadata"),
        TOKEN_METADATA_PROGRAM_ID.toBuffer(),
        mintKey.toBuffer(),
      ],
      TOKEN_METADATA_PROGRAM_ID,
    );

    const metadataAccount = await Metadata.fromAccountAddress(
      connection,
      metadataPda,
    );
    const metadataUri = trimNullChars(metadataAccount.data.uri);

    let metadataJson: any = {};
    if (metadataUri) {
      try {
        const response = await fetch(metadataUri, {
          signal: AbortSignal.timeout(5000),
        });
        if (response.ok) {
          metadataJson = await response.json();
        }
      } catch (e) {
        console.warn(`Failed to fetch metadata URI for ${mint}:`, e);
      }
    }

    const result = {
      name:
        trimNullChars(metadataAccount.data.name) || `NFT ${mint.slice(0, 8)}`,
      image: resolveIpfsUri(
        String(
          metadataJson?.image ||
            metadataJson?.properties?.files?.[0]?.uri ||
            `https://via.placeholder.com/400x400/1A1030/7C3AED?text=${mint.slice(0, 8)}`,
        ),
      ),
      description:
        String(metadataJson?.description || metadataJson?.name || "") || "NFT",
      creator:
        metadataAccount.updateAuthority?.toBase58() || walletAddress || "",
    };

    metadataCache.set(mint, result);
    return result;
  } catch (e) {
    console.warn(`Failed to fetch metadata for ${mint}:`, e);
    return null;
  }
}

export function getCachedMetadata(mint: string) {
  return metadataCache.get(mint);
}
