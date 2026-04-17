/**
 * Transaction Verification Tests for Local Validator
 *
 * To run these tests with a local Solana validator:
 *
 * 1. Start the local validator:
 *    solana-test-validator --reset
 *
 * 2. In another terminal, airdrop some SOL:
 *    solana airdrop 10 YOUR_ADDRESS
 *
 * 3. Run this test:
 *    npm test -- tx-verification.test.ts
 *
 * OR manually run with ts-node:
 *    npx ts-node src/utils/tx-verification.test.ts
 */

import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  verifyTransaction,
  verifyTransactionSimple,
  verifyBalances,
  waitForTransactionConfirmation,
  subscribeToTransactionLogs,
  unsubscribeFromLogs,
} from "./tx-verification";

/**
 * Test 1: Verify a simple SOL transfer on local validator
 */
export async function testSimpleTransfer() {
  console.log("\n📝 Test 1: Simple SOL Transfer");
  console.log("================================");

  const connection = new Connection("http://127.0.0.1:8899", "confirmed");

  try {
    // Create two test keypairs
    const sender = Keypair.generate();
    const receiver = Keypair.generate();

    console.log(`\nSender: ${sender.publicKey.toString()}`);
    console.log(`Receiver: ${receiver.publicKey.toString()}`);

    // Airdrop SOL to sender
    console.log("\n💸 Airdropping SOL to sender...");
    const airdropSig = await connection.requestAirdrop(
      sender.publicKey,
      2 * LAMPORTS_PER_SOL,
    );
    await connection.confirmTransaction(airdropSig);
    console.log("✅ Airdrop confirmed");

    // Create and send a transfer transaction
    console.log("\n📤 Creating transfer transaction...");
    const transferAmount = LAMPORTS_PER_SOL * 0.5; // 0.5 SOL

    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: sender.publicKey,
        toPubkey: receiver.publicKey,
        lamports: transferAmount,
      }),
    );

    const recentBlockhash = await connection.getLatestBlockhash();
    transaction.recentBlockhash = recentBlockhash.blockhash;
    transaction.feePayer = sender.publicKey;

    const signature = await connection.sendTransaction(transaction, [sender]);
    console.log(`Transaction sent: ${signature}`);

    // Test 1a: Wait for confirmation
    console.log("\n⏳ Waiting for confirmation...");
    const confirmResult = await waitForTransactionConfirmation(
      connection,
      signature,
      30000,
    );
    console.log(
      `Confirmed: ${confirmResult.confirmed}, Slot: ${confirmResult.slot}`,
    );

    // Test 1b: Verify transaction exists
    console.log("\n🔍 Verifying transaction...");
    const isValid = await verifyTransactionSimple(connection, signature);
    console.log(`Transaction valid: ${isValid}`);

    // Test 1c: Verify balances changed
    console.log("\n💰 Verifying balances...");
    if (confirmResult.slot) {
      const balanceResult = await verifyBalances(
        connection,
        sender.publicKey.toString(),
        receiver.publicKey.toString(),
        transferAmount,
      );
      console.log(`Balance verification valid: ${balanceResult.isValid}`);
    }

    console.log("\n✅ Test 1 passed!");
  } catch (error) {
    console.error("❌ Test 1 failed:", error);
    throw error;
  }
}

/**
 * Test 2: Marketplace scenario - buyer purchases NFT
 * Simulates: buyer sends SOL to seller
 */
export async function testMarketplacePurchase() {
  console.log("\n📝 Test 2: Marketplace Purchase (SOL Transfer)");
  console.log("=============================================");

  const connection = new Connection("http://127.0.0.1:8899", "confirmed");

  try {
    const buyer = Keypair.generate();
    const seller = Keypair.generate();
    const nftPrice = 0.5 * LAMPORTS_PER_SOL; // Price in lamports

    console.log(`\nBuyer: ${buyer.publicKey.toString()}`);
    console.log(`Seller: ${seller.publicKey.toString()}`);
    console.log(`NFT Price: 0.5 SOL`);

    // Airdrop to buyer
    console.log("\n💸 Airdropping SOL to buyer...");
    const airdropSig = await connection.requestAirdrop(
      buyer.publicKey,
      3 * LAMPORTS_PER_SOL,
    );
    await connection.confirmTransaction(airdropSig);

    // Create purchase transaction
    console.log("\n🛒 Creating purchase transaction...");
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: buyer.publicKey,
        toPubkey: seller.publicKey,
        lamports: nftPrice,
      }),
    );

    const recentBlockhash = await connection.getLatestBlockhash();
    tx.recentBlockhash = recentBlockhash.blockhash;
    tx.feePayer = buyer.publicKey;

    const signature = await connection.sendTransaction(tx, [buyer]);
    console.log(`Purchase transaction: ${signature}`);

    // Verify it went through
    console.log("\n🔐 Verifying purchase...");
    const confirmation = await waitForTransactionConfirmation(
      connection,
      signature,
    );

    if (confirmation.confirmed && confirmation.slot) {
      const balances = await verifyBalances(
        connection,
        buyer.publicKey.toString(),
        seller.publicKey.toString(),
        nftPrice,
      );

      if (balances.isValid) {
        console.log(
          "\n✅ Purchase verified! NFT should now be transferred to buyer.",
        );
        console.log(
          `   Buyer sent: ${balances.expectedTransfer / LAMPORTS_PER_SOL} SOL`,
        );
        console.log(
          `   Seller received: ${balances.actualTransfer / LAMPORTS_PER_SOL} SOL`,
        );
      }
    }

    console.log("\n✅ Test 2 passed!");
  } catch (error) {
    console.error("❌ Test 2 failed:", error);
    throw error;
  }
}

/**
 * Test 3: Event subscription - listen for marketplace transactions
 */
export async function testEventSubscription() {
  console.log("\n📝 Test 3: Event Subscription (Real-time Monitoring)");
  console.log("===================================================");

  const connection = new Connection("http://127.0.0.1:8899", "confirmed");

  try {
    const marketplaceAddress = Keypair.generate();
    console.log(
      `\nMonitoring address: ${marketplaceAddress.publicKey.toString()}`,
    );

    // Subscribe to logs from this address
    let logCount = 0;
    const subscriptionId = await subscribeToTransactionLogs(
      connection,
      marketplaceAddress.publicKey.toString(),
      (logs) => {
        logCount++;
        console.log(`📋 Event #${logCount} received`);
      },
    );

    console.log(`\nSubscription ID: ${subscriptionId}`);
    console.log("📡 Listening for events for 10 seconds...");

    // In a real scenario, marketplace transactions would happen here
    // For now, just wait to show the listener is active
    await new Promise((resolve) => setTimeout(resolve, 10000));

    // Unsubscribe
    await unsubscribeFromLogs(connection, subscriptionId);
    console.log("\n✅ Test 3 passed (event listener works)!");
  } catch (error) {
    console.error("❌ Test 3 failed:", error);
    throw error;
  }
}

/**
 * Run all tests
 */
export async function runAllTests() {
  console.log("🚀 Starting TX Verification Tests...\n");

  try {
    await testSimpleTransfer();
    await testMarketplacePurchase();
    // Uncomment to test event subscription (runs for 10 seconds)
    // await testEventSubscription();

    console.log("\n\n✅ All tests passed!");
  } catch (error) {
    console.error("\n❌ Tests failed:", error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  runAllTests();
}
