"use client";

import { useState } from "react";

interface BulkMintModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BulkMintModal({ isOpen, onClose }: BulkMintModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  const handleBulkMint = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      console.log("🚀 Triggering bulk mint endpoint...");

      const response = await fetch("http://localhost:8080/api/nfts/bulk-mint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(
          errData.error || errData.message || "Failed to start bulk minting",
        );
      }

      const data = await response.json();
      setResult(data.data);
      console.log("✅ Bulk minting completed:", data.data);
    } catch (err: any) {
      setError(err.message || "Failed to bulk mint seeded NFTs");
      console.error("❌ Error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 p-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-4">🚀 Bulk Mint Seeded NFTs</h2>

        {!result ? (
          <>
            <p className="text-gray-600 mb-6">
              This will convert all seeded NFTs from the database into real
              on-chain Solana tokens. Each NFT will:
            </p>

            <div className="bg-blue-50 p-4 rounded-lg mb-6 space-y-2">
              <p className="text-sm">✅ Create a real SPL token mint</p>
              <p className="text-sm">
                ✅ Set up seller's Associated Token Account
              </p>
              <p className="text-sm">✅ Mint 1 token to seller</p>
              <p className="text-sm">
                ✅ Update database with real mint address
              </p>
            </div>

            <div className="bg-yellow-50 p-4 rounded-lg mb-6 border border-yellow-200">
              <p className="text-sm text-yellow-800">
                ⚠️ <strong>Requirements:</strong> Backend keypair must have at
                least 0.1 SOL. This will take a few minutes.
              </p>
            </div>

            {error && (
              <div className="bg-red-50 p-4 rounded-lg mb-6 border border-red-200">
                <p className="text-sm text-red-800">❌ {error}</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={onClose}
                disabled={loading}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkMint}
                disabled={loading}
                className="flex-1 px-4 py-3 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold"
              >
                {loading ? "Minting..." : "Start Bulk Mint"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-4">
              <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                <p className="text-lg font-semibold text-green-800">
                  ✅ Bulk Mint Complete!
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Total NFTs</p>
                  <p className="text-2xl font-bold text-gray-800">
                    {result.total}
                  </p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Minted</p>
                  <p className="text-2xl font-bold text-green-600">
                    {result.minted}
                  </p>
                </div>
                <div className="bg-red-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Failed</p>
                  <p className="text-2xl font-bold text-red-600">
                    {result.failed}
                  </p>
                </div>
              </div>

              {result.details && result.details.length > 0 && (
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="font-semibold mb-3">Details:</p>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {result.details.map((item: any, i: number) => (
                      <div
                        key={i}
                        className="text-sm p-2 bg-white rounded border"
                      >
                        <p className="font-semibold">{item.nftName}</p>
                        {item.status === "success" ? (
                          <>
                            <p className="text-xs text-gray-600">
                              Old: {item.oldMintAddress.slice(0, 12)}...
                            </p>
                            <p className="text-xs text-green-600">
                              ✅ New: {item.newMintAddress.slice(0, 12)}...
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-red-600">
                            ❌ Error: {item.error}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="w-full mt-6 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-semibold"
            >
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}
