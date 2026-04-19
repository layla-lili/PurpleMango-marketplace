"use client";

import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { useState, useRef, useEffect } from "react";
import { Transaction } from "@solana/web3.js";

export default function DebugTestPage() {
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [testData, setTestData] = useState({
    mintAddress: "",
    listingId: "",
    buyerAddress: publicKey?.toString() || "",
  });
  const logsEndRef = useRef<HTMLDivElement>(null);

  const addLog = (
    message: string,
    type: "info" | "success" | "error" = "info",
  ) => {
    const timestamp = new Date().toLocaleTimeString();
    const prefix = type === "success" ? "✅" : type === "error" ? "❌" : "ℹ️";
    setLogs((prev) => [...prev, `${timestamp} ${prefix} ${message}`]);
  };

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const testBackendHealth = async () => {
    addLog("Testing backend health...");
    try {
      const res = await fetch("http://localhost:8080/health");
      const data = await res.json();
      addLog(`Backend: ${data.status}`, "success");
    } catch (error) {
      addLog(`Backend error: ${(error as Error).message}`, "error");
    }
  };

  const testMintNFT = async () => {
    if (!publicKey) {
      addLog("Connect wallet first", "error");
      return;
    }

    setLoading(true);
    addLog("Step 1: Minting real NFT...");

    try {
      const res = await fetch("http://localhost:8080/api/nfts/mint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Test NFT ${Date.now()}`,
          owner: publicKey.toString(),
          description: "Debug test NFT",
          image: "https://via.placeholder.com/400",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        addLog(`Mint failed: ${data.message}`, "error");
        return;
      }

      const mint = data.data.mintAddress;
      const isReal = !mint.startsWith("temp_");

      addLog(`Minted NFT: ${mint}`, "success");
      addLog(
        `Type: ${isReal ? "REAL on-chain ✅" : "TEMPORARY ❌"}`,
        isReal ? "success" : "error",
      );

      setTestData((prev) => ({ ...prev, mintAddress: mint }));
    } catch (error) {
      addLog(`Mint error: ${(error as Error).message}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const testListNFT = async () => {
    if (!testData.mintAddress) {
      addLog("Mint an NFT first", "error");
      return;
    }

    if (!publicKey) {
      addLog("Connect wallet first", "error");
      return;
    }

    setLoading(true);
    addLog("Step 2: Creating listing...");

    try {
      const res = await fetch("http://localhost:8080/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mintAddress: testData.mintAddress,
          seller: publicKey.toString(),
          price: 1.5,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        addLog(`Listing failed: ${data.message || data.error}`, "error");
        return;
      }

      const listingId = data.data.id || data.data.listingId;
      addLog(`Listing created: ${listingId}`, "success");
      setTestData((prev) => ({ ...prev, listingId }));
    } catch (error) {
      addLog(`Listing error: ${(error as Error).message}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const testBuyNFT = async () => {
    if (!testData.listingId) {
      addLog("Create listing first", "error");
      return;
    }

    if (!publicKey || !signTransaction) {
      addLog("Connect wallet first", "error");
      return;
    }

    setLoading(true);
    addLog("Step 3: Starting buy flow (max 3 retries)...");

    // Buy with retry
    let attempt = 0;
    const maxRetries = 3;

    const doAttempt = async () => {
      attempt++;
      addLog(`Buy attempt ${attempt}/${maxRetries}...`);

      try {
        // Create transaction
        addLog("Creating buy transaction from backend...");
        const txRes = await fetch(
          "http://localhost:8080/api/transactions/create-buy-tx",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              listingId: testData.listingId,
              buyerAddress: publicKey.toString(),
            }),
          },
        );

        if (!txRes.ok) {
          const err = await txRes.json();
          addLog(`TX creation failed: ${err.message}`, "error");
          setLoading(false);
          return;
        }

        const txData = await txRes.json();
        addLog(`Got transaction (${txData.data.transaction.length} bytes)`);

        // Deserialize
        addLog("Deserializing transaction...");
        const txBuffer = Buffer.from(txData.data.transaction, "base64");
        const tx = Transaction.from(txBuffer);
        addLog(`Transaction deserialized ✅`);

        // REPLACE with FRESH BLOCKHASH (CRITICAL FIX!)
        addLog("Replacing blockhash with fresh one...");
        const { blockhash, lastValidBlockHeight } =
          await connection.getLatestBlockhash("confirmed");
        tx.recentBlockhash = blockhash;
        tx.lastValidBlockHeight = lastValidBlockHeight;
        addLog(`Blockhash replaced with fresh one ✅`);

        // Sign
        addLog("Waiting for wallet signature...");
        const signedTx = await signTransaction(tx);
        addLog(`Transaction signed ✅`);

        // Send
        addLog("Sending transaction to network...");
        const signature = await connection.sendRawTransaction(
          signedTx.serialize(),
          {
            skipPreflight: false, // Enable preflight simulation for safety
            preflightCommitment: "confirmed",
          },
        );
        addLog(`Sent! Signature: ${signature.slice(0, 15)}...`);

        // Confirm
        addLog("Waiting for confirmation (30 sec timeout)...");
        const timeout = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Confirmation timeout")), 30000),
        );

        await Promise.race([
          connection.confirmTransaction(signature, "confirmed"),
          timeout,
        ]);

        addLog("Transaction confirmed! ✅", "success");

        // Confirm with backend
        addLog("Confirming purchase with backend...");
        const confirmRes = await fetch(
          "http://localhost:8080/api/transactions/confirm-purchase",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              listingId: testData.listingId,
              buyerAddress: publicKey.toString(),
              transactionHash: signature,
            }),
          },
        );

        if (!confirmRes.ok) {
          addLog("Backend confirmation failed (but TX was sent)", "error");
        } else {
          addLog("Purchase confirmed with backend ✅", "success");
        }

        setLoading(false);
      } catch (error: any) {
        const msg = error.message || JSON.stringify(error);
        addLog(`Attempt ${attempt} failed: ${msg}`, "error");

        // Check for blockhash error
        const isBlockhashError =
          msg.includes("Blockhash not found") ||
          msg.includes("blockhash") ||
          msg.includes("too old");

        if (isBlockhashError && attempt < maxRetries) {
          addLog(`Blockhash expired, retrying in 1 second...`);
          await new Promise((resolve) => setTimeout(resolve, 1000));
          return doAttempt();
        } else if (isBlockhashError) {
          addLog(
            `All ${maxRetries} attempts failed with blockhash errors`,
            "error",
          );
        }

        setLoading(false);
      }
    };

    await doAttempt();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            🧪 NFT Marketplace Debug
          </h1>
          <p className="text-gray-400">
            Connected:{" "}
            {publicKey
              ? publicKey.toString().slice(0, 10) + "..."
              : "Not connected"}
          </p>
        </div>

        {/* Control Panel */}
        <div className="bg-slate-800 rounded-lg p-6 mb-6 border border-slate-700">
          <h2 className="text-xl font-bold text-white mb-4">Test Flow</h2>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <button
              onClick={testBackendHealth}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 text-white rounded font-semibold"
            >
              🔍 Check Backend
            </button>

            <button
              onClick={testMintNFT}
              disabled={loading || !publicKey}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-500 text-white rounded font-semibold"
            >
              1️⃣ Mint NFT
            </button>

            <button
              onClick={testListNFT}
              disabled={loading || !testData.mintAddress}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-500 text-white rounded font-semibold"
            >
              2️⃣ List NFT
            </button>

            <button
              onClick={testBuyNFT}
              disabled={loading || !testData.listingId}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-500 text-white rounded font-semibold"
            >
              3️⃣ Buy NFT
            </button>
          </div>

          {/* Status Display */}
          <div className="bg-slate-700 p-4 rounded border border-slate-600">
            <p className="text-sm text-gray-300 mb-2">
              <strong>Mint:</strong> {testData.mintAddress || "None"}
            </p>
            <p className="text-sm text-gray-300">
              <strong>Listing:</strong> {testData.listingId || "None"}
            </p>
          </div>
        </div>

        {/* Logs */}
        <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
          <h2 className="text-xl font-bold text-white mb-4">📋 Debug Logs</h2>
          <div className="bg-black rounded p-4 h-96 overflow-y-auto font-mono text-sm">
            {logs.length === 0 ? (
              <p className="text-gray-500">Logs will appear here...</p>
            ) : (
              logs.map((log, idx) => (
                <div
                  key={idx}
                  className={
                    log.includes("✅")
                      ? "text-green-400"
                      : log.includes("❌")
                        ? "text-red-400"
                        : "text-blue-400"
                  }
                >
                  {log}
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>

          <button
            onClick={() => setLogs([])}
            className="mt-4 px-3 py-1 text-sm bg-slate-700 hover:bg-slate-600 text-gray-300 rounded"
          >
            Clear Logs
          </button>
        </div>
      </div>
    </div>
  );
}
