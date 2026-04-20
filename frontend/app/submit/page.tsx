// src/app/submit/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";

export default function SubmitPage() {
  const router = useRouter();
  const [mintAddress, setMintAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const response = await fetch("http://localhost:8080/api/nfts/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mintAddress }),
      });

      const data = await response.json();

      if (response.ok) {
        alert("NFT submitted successfully! 🎉");
        setMintAddress("");
        router.push("/explore");
      } else {
        alert(`Error: ${data.error || "Failed to submit NFT"}`);
      }
    } catch (error) {
      console.error("Error submitting NFT:", error);
      alert(
        "Error submitting NFT. Make sure the backend is running on http://localhost:8080",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Header />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-slate-800 rounded-lg shadow-lg p-8 border border-amber-600/30">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent mb-6">
            Submit an NFT
          </h1>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                NFT Mint Address
              </label>
              <input
                type="text"
                value={mintAddress}
                onChange={(e) => setMintAddress(e.target.value)}
                placeholder="Enter Solana mint address"
                className="w-full px-4 py-3 bg-slate-700 border border-amber-600/30 text-gray-200 rounded-lg focus:ring-2 focus:ring-amber-600 focus:border-transparent placeholder-gray-500"
                required
              />
              <p className="mt-2 text-sm text-gray-400">
                Enter the mint address of the NFT you want to add to the
                marketplace
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-gradient-to-r from-amber-600 to-orange-500 text-white py-3 rounded-lg font-semibold hover:from-amber-700 hover:to-orange-600 disabled:opacity-50 transition"
            >
              {submitting ? "Submitting..." : "Submit NFT"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
