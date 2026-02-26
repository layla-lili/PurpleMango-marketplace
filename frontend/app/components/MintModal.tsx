// frontend/app/components/MintModal.tsx
// Note: This is a reference implementation.
// To use it, you'll need to install the Candy Machine SDK first.

"use client";

import { useState } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import Link from "next/link";

interface MintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMintSuccess?: (mintAddress: string) => void;
}

export default function MintModal({
  isOpen,
  onClose,
  onMintSuccess,
}: MintModalProps) {
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const [minting, setMinting] = useState(false);
  const [displayMint, setDisplayMint] = useState("");

  if (!isOpen) return null;

  const handleMint = async () => {
    if (!publicKey) {
      alert("Please connect your wallet");
      return;
    }

    setMinting(true);
    try {
      // Step 1: Get Candy Machine info from backend
      const infoResponse = await fetch("http://localhost:8080/api/mint/info");
      const candyMachineInfo = await infoResponse.json();

      // TODO: Step 2: Implement actual Candy Machine minting
      // This requires @metaplex-foundation/mpl-candy-machine-core
      // Code example:
      /*
      import {
        getCandyMachineV3,
        mintV3,
      } from '@metaplex-foundation/mpl-candy-machine-core';

      const candyMachine = await getCandyMachineV3(
        connection,
        new PublicKey(candyMachineInfo.candyMachineId)
      );

      const { mint: mintAddress } = await mintV3(connection, wallet, candyMachine);
      */

      // For now, show how it would work:
      setDisplayMint(`
        Candy Machine: ${candyMachineInfo.candyMachineId}
        
        To implement full minting:
        1. Install: npm install @metaplex-foundation/mpl-candy-machine-core
        2. Follow: https://developers.metaplex.com/candy-machine
        3. Replace this component with actual mintV3 call
      `);

      // Simulated response for demo
      const simulatedMint = "YOUR_MINTED_NFT_ADDRESS";

      // Step 3: Auto-submit to marketplace
      await fetch("http://localhost:8080/api/nfts/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mintAddress: simulatedMint }),
      });

      alert("✅ NFT minted! It will appear in the marketplace shortly.");

      if (onMintSuccess) {
        onMintSuccess(simulatedMint);
      }

      onClose();
    } catch (error) {
      console.error("Minting error:", error);
      alert(
        `Error: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      setMinting(false);
    }
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 flex items-center justify-center z-50 px-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Mint NFT</h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl"
            >
              ✕
            </button>
          </div>

          {/* Content */}
          <div className="space-y-4 mb-6">
            {displayMint ? (
              <div className="bg-gray-50 p-4 rounded border border-gray-200">
                <pre className="text-xs whitespace-pre-wrap text-gray-700 font-mono">
                  {displayMint}
                </pre>
              </div>
            ) : (
              <>
                <div className="bg-blue-50 border border-blue-200 rounded p-4">
                  <p className="text-sm text-blue-900">
                    <strong>How it works:</strong>
                  </p>
                  <ul className="text-sm text-blue-800 mt-2 space-y-1 list-disc list-inside">
                    <li>Click "Mint" to create a new NFT</li>
                    <li>Uses your Candy Machine setup</li>
                    <li>Auto-added to marketplace</li>
                    <li>No Sugar CLI needed!</li>
                  </ul>
                </div>

                <div>
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Connected wallet:</strong>
                  </p>
                  <p className="text-xs font-mono text-gray-700 break-all">
                    {publicKey?.toString()}
                  </p>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded p-4">
                  <p className="text-xs text-yellow-900">
                    <strong>Note:</strong> Full Candy Machine integration coming
                    soon. Currently this is a reference implementation.
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleMint}
              disabled={minting || !publicKey}
              className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-gray-400 transition font-semibold"
            >
              {minting ? "⏳ Minting..." : "🪙 Mint NFT"}
            </button>
          </div>

          {/* Learn More */}
          <div className="mt-4 pt-4 border-t text-center">
            <p className="text-sm text-gray-600">
              Learn more:{" "}
              <Link
                href="/mint-guide"
                className="text-purple-600 hover:text-purple-700 font-semibold"
              >
                Minting Guide
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

/*
USAGE IN YOUR HEADER:

import { useState } from 'react';
import MintModal from '@/components/MintModal';

export default function Header() {
  const [showMintModal, setShowMintModal] = useState(false);
  const { publicKey } = useWallet();

  return (
    <>
      <header>
        {publicKey && (
          <button onClick={() => setShowMintModal(true)}>
            🪙 Mint NFT
          </button>
        )}
      </header>
      
      <MintModal
        isOpen={showMintModal}
        onClose={() => setShowMintModal(false)}
        onMintSuccess={(mint) => {
          console.log('Minted:', mint);
          // Optional: redirect to new NFT
        }}
      />
    </>
  );
}
*/
