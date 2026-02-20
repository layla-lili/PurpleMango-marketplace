import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { NftMarketplace } from "../target/types/nft_marketplace";

describe("nft_marketplace", () => {
  // Configure the client to use the local cluster.
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.nftMarketplace as Program<NftMarketplace>;

  it("Can list an NFT", async () => {
    // This is a placeholder test demonstrating the available instructions
    console.log("Program ID:", program.programId.toString());
    console.log("Available instructions: list_nft, buy_nft, cancel_listing");
  });
});
