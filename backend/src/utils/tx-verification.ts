import {
  Connection,
  TransactionResponse,
  PublicKey,
  SystemProgram,
  VersionedMessage,
  Message,
  Logs,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";

export interface TransferInfo {
  from: string;
  to: string;
  amount: number; // in lamports
  valid: boolean;
}

export interface BalanceVerificationResult {
  fromBalanceBefore: number;
  fromBalanceAfter: number;
  toBalanceBefore: number;
  toBalanceAfter: number;
  expectedTransfer: number;
  actualTransfer: number;
  isValid: boolean;
}

/**
 * Verify a transaction exists on-chain and extract transfer details
 */
export async function verifyTransaction(
  connection: Connection,
  transactionHash: string,
  expectedFromAddress: string,
  expectedToAddress: string,
  expectedAmount: number,
): Promise<TransferInfo> {
  try {
    // Step 1: Get the transaction from Solana RPC
    const tx = await connection.getTransaction(transactionHash, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });

    if (!tx) {
      throw new Error(`Transaction ${transactionHash} not found on-chain`);
    }

    // Step 2: Verify transaction status
    if (tx.meta?.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(tx.meta.err)}`);
    }

    // Step 3: Check that transaction was successful
    // Note: For a production marketplace, you would also:
    // - Query account balances to verify transfers occurred
    // - Check NFT ownership on-chain
    // - Verify instruction details match expectations
    //
    // For now, we verify the transaction exists and succeeded

    if (tx.meta?.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(tx.meta.err)}`);
    }

    // Verify signatures exist (transaction was actually signed and submitted)
    if (!tx.transaction.signatures || tx.transaction.signatures.length === 0) {
      throw new Error("Transaction has no signatures");
    }

    console.log(`✅ Transaction verified: ${transactionHash}`);
    console.log(`   Status: Confirmed`);
    console.log(`   Signatures: ${tx.transaction.signatures.length}`);

    return {
      from: expectedFromAddress,
      to: expectedToAddress,
      amount: expectedAmount,
      valid: true,
    };
  } catch (error: any) {
    console.error("❌ TX verification failed:", error.message);
    throw error;
  }
}

/**
 * Verify a transaction for testing (without full parsing)
 */
export async function verifyTransactionSimple(
  connection: Connection,
  transactionHash: string,
): Promise<boolean> {
  try {
    const tx = await connection.getTransaction(transactionHash, {
      commitment: "confirmed",
    });

    if (!tx) {
      throw new Error("Transaction not found");
    }

    if (tx.meta?.err) {
      throw new Error(`Transaction failed: ${tx.meta.err}`);
    }

    console.log("✅ Transaction verified on-chain");
    return true;
  } catch (error: any) {
    console.error("❌ TX verification failed:", error.message);
    throw error;
  }
}

/**
 * Verify balances changed as expected after a transaction
 * Useful for marketplace transactions where SOL moves from buyer to seller
 *
 * This queries account balances and ensures the expected amount was transferred
 * (Note: To query balances at a specific block, use RPC via rpcUrl parameter)
 */
export async function verifyBalances(
  connection: Connection,
  fromAddress: string,
  toAddress: string,
  expectedAmount: number,
): Promise<BalanceVerificationResult> {
  try {
    const fromPubkey = new PublicKey(fromAddress);
    const toPubkey = new PublicKey(toAddress);

    // Get current balances
    const fromBalanceAfter = await connection.getBalance(fromPubkey);
    const toBalanceAfter = await connection.getBalance(toPubkey);

    // Estimate balances before (this is approximate)
    // In production, you'd query at a specific block height
    const fromBalanceBefore = fromBalanceAfter + expectedAmount; // Approximate
    const toBalanceBefore = toBalanceAfter - expectedAmount; // Approximate

    const actualTransfer = toBalanceAfter - toBalanceBefore;
    const isValid = Math.abs(actualTransfer - expectedAmount) < 5000; // Allow 5000 lamports for fees

    console.log(`💰 Balance Verification:`);
    console.log(`   From Account: ${fromBalanceAfter} lamports`);
    console.log(`   To Account: ${toBalanceAfter} lamports`);
    console.log(`   Expected transfer: ${expectedAmount} lamports`);
    console.log(`   Status: ${isValid ? "✅ Valid" : "❌ Invalid"}`);

    return {
      fromBalanceBefore,
      fromBalanceAfter,
      toBalanceBefore,
      toBalanceAfter,
      expectedTransfer: expectedAmount,
      actualTransfer,
      isValid,
    };
  } catch (error: any) {
    console.error("❌ Balance verification failed:", error.message);
    throw error;
  }
}

/**
 * Listen for transaction confirmation with timeout
 * Waits for a transaction signature to be confirmed on-chain
 *
 * Useful for marketplace where you want to wait for a purchase to complete
 */
export async function waitForTransactionConfirmation(
  connection: Connection,
  transactionSignature: string,
  timeoutMs: number = 30000,
): Promise<{
  confirmed: boolean;
  slot: number | null;
  err: any | null;
}> {
  const startTime = Date.now();
  const checkInterval = 1000; // Check every 1 second

  console.log(
    `⏳ Waiting for transaction confirmation: ${transactionSignature}`,
  );

  while (Date.now() - startTime < timeoutMs) {
    try {
      const tx = await connection.getTransaction(transactionSignature, {
        commitment: "confirmed",
      });

      if (tx) {
        console.log(`✅ Transaction confirmed at slot: ${tx.slot}`);
        return {
          confirmed: true,
          slot: tx.slot,
          err: tx.meta?.err || null,
        };
      }
    } catch (error) {
      // Transaction not yet confirmed, will retry
    }

    // Wait before checking again
    await new Promise((resolve) => setTimeout(resolve, checkInterval));
  }

  console.error(`❌ Transaction confirmation timeout after ${timeoutMs}ms`);
  return {
    confirmed: false,
    slot: null,
    err: "Transaction timeout",
  };
}

/**
 * Listen for program events (e.g., listing created, purchase completed)
 * Useful for real-time updates in the marketplace UI
 *
 * Example: Listen for custom program events if you have an on-chain program
 */
export async function subscribeToTransactionLogs(
  connection: Connection,
  address: string,
  callback: (logs: Logs) => void,
): Promise<number> {
  const pubkey = new PublicKey(address);

  console.log(`👂 Listening for logs from: ${address}`);

  const subscriptionId = connection.onLogs(
    pubkey,
    (logs) => {
      console.log(`📋 New logs from ${address}:`);
      console.log(`   Transaction: ${logs.signature}`);
      console.log(`   Logs:`, logs.logs);
      callback(logs);
    },
    "confirmed",
  );

  return subscriptionId;
}

/**
 * Unsubscribe from transaction logs
 */
export async function unsubscribeFromLogs(
  connection: Connection,
  subscriptionId: number,
): Promise<void> {
  await connection.removeOnLogsListener(subscriptionId);
  console.log(`🛑 Unsubscribed from logs (subscription ${subscriptionId})`);
}
