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
      <div className="bg-slate-900 rounded-lg shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto border border-amber-600/30">
        {/* Header with Gradient */}
        <div className="bg-gradient-to-r from-amber-600 to-orange-500 p-6 sticky top-0 z-10">
          <h2 className="text-2xl font-bold text-white">
            🚀 Bulk Mint Seeded NFTs
          </h2>
        </div>

        <div className="p-6">
          {!result ? (
            <>
              <p className="text-gray-300 mb-6">
                This will convert all seeded NFTs from the database into real
                on-chain Solana tokens. Each NFT will:
              </p>

              <div className="bg-slate-800 border border-blue-500/30 p-4 rounded-lg mb-6 space-y-2">
                <p className="text-sm text-blue-300">
                  ✅ Create a real SPL token mint
                </p>
                <p className="text-sm text-blue-300">
                  ✅ Set up seller's Associated Token Account
                </p>
                <p className="text-sm text-blue-300">
                  ✅ Mint 1 token to seller
                </p>
                <p className="text-sm text-blue-300">
                  ✅ Update database with real mint address
                </p>
              </div>

              <div className="bg-slate-800 border border-amber-500/30 p-4 rounded-lg mb-6">
                <p className="text-sm text-amber-300">
                  ⚠️ <strong>Requirements:</strong> Backend keypair must have at
                  least 0.1 SOL. This will take a few minutes.
                </p>
              </div>

              {error && (
                <div className="bg-slate-800 border border-red-500/30 p-4 rounded-lg mb-6">
                  <p className="text-sm text-red-400">❌ {error}</p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  disabled={loading}
                  className="flex-1 px-4 py-2 border border-gray-600 text-gray-300 rounded-lg hover:bg-slate-800 hover:border-gray-500 disabled:opacity-50 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkMint}
                  disabled={loading}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-amber-600 to-orange-500 text-white rounded-lg hover:from-amber-700 hover:to-orange-600 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed font-semibold transition shadow-lg"
                >
                  {loading ? "Minting..." : "Start Bulk Mint"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4">
                <div className="bg-gradient-to-r from-green-900 to-emerald-900 border border-green-500/30 p-4 rounded-lg">
                  <p className="text-lg font-semibold text-green-300">
                    ✅ Bulk Mint Complete!
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-800 border border-gray-700 p-4 rounded-lg">
                    <p className="text-sm text-gray-400">Total NFTs</p>
                    <p className="text-2xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
                      {result.total}
                    </p>
                  </div>
                  <div className="bg-slate-800 border border-green-500/30 p-4 rounded-lg">
                    <p className="text-sm text-gray-400">Minted</p>
                    <p className="text-2xl font-bold text-green-400">
                      {result.minted}
                    </p>
                  </div>
                  <div className="bg-slate-800 border border-red-500/30 p-4 rounded-lg">
                    <p className="text-sm text-gray-400">Failed</p>
                    <p className="text-2xl font-bold text-red-400">
                      {result.failed}
                    </p>
                  </div>
                </div>

                {result.details && result.details.length > 0 && (
                  <div className="bg-slate-800 border border-gray-700 p-4 rounded-lg">
                    <p className="font-semibold text-gray-200 mb-3">Details:</p>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {result.details.map((item: any, i: number) => (
                        <div
                          key={i}
                          className="text-sm p-2 bg-slate-700 rounded border border-gray-600"
                        >
                          <p className="font-semibold text-amber-300">
                            {item.nftName}
                          </p>
                          {item.status === "success" ? (
                            <>
                              <p className="text-xs text-gray-400">
                                Old: {item.oldMintAddress.slice(0, 12)}...
                              </p>
                              <p className="text-xs text-green-400">
                                ✅ New: {item.newMintAddress.slice(0, 12)}...
                              </p>
                            </>
                          ) : (
                            <p className="text-xs text-red-400">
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
                className="w-full mt-6 px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-500 text-white rounded-lg hover:from-amber-700 hover:to-orange-600 font-semibold transition shadow-lg"
              >
                Close
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
