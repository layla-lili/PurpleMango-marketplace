"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import Header from "@/components/Header";
import Image from "next/image";
import {
  getPresetsForCollection,
  AttributePreset,
} from "@/utils/attributePresets";

interface Attribute {
  trait_type: string;
  value: string;
}

export default function MintPage() {
  const router = useRouter();
  const { publicKey } = useWallet();

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    imageUrl: "",
    collection: "general",
  });
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [attributeInput, setAttributeInput] = useState({
    trait_type: "",
    value: "",
  });
  const [minting, setMinting] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [error, setError] = useState("");

  // Get suggested attributes based on collection
  const suggestedAttributes = useMemo(
    () => getPresetsForCollection(formData.collection),
    [formData.collection],
  );

  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "imageUrl") {
      setImageLoadError(false);
      setPreview(value);
    }
  };

  const handleAttributeInputChange = (
    field: "trait_type" | "value",
    value: string,
  ) => {
    setAttributeInput((prev) => ({ ...prev, [field]: value }));
  };

  const addAttribute = () => {
    if (attributeInput.trait_type.trim() && attributeInput.value.trim()) {
      setAttributes([...attributes, { ...attributeInput }]);
      setAttributeInput({ trait_type: "", value: "" });
    }
  };

  const addSuggestedAttribute = (trait_type: string, value: string) => {
    const newAttribute = { trait_type, value };
    // Check if this exact attribute already exists
    const exists = attributes.some(
      (attr) => attr.trait_type === trait_type && attr.value === value,
    );
    if (!exists) {
      setAttributes([...attributes, newAttribute]);
    }
  };

  const removeAttribute = (index: number) => {
    setAttributes(attributes.filter((_, i) => i !== index));
  };

  const handleMint = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    if (!formData.name.trim()) {
      setError("NFT name is required");
      return;
    }

    setMinting(true);

    try {
      // Convert attributes array to record object for backend
      // Frontend: [{ trait_type: "rarity", value: "rare" }]
      // Backend expects: { "rarity": "rare" }
      const attributesRecord = attributes.reduce(
        (acc, attr) => {
          acc[attr.trait_type] = attr.value;
          return acc;
        },
        {} as Record<string, string>,
      );

      const response = await fetch("http://localhost:8080/api/nfts/mint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          image: formData.imageUrl || null,
          owner: publicKey.toString(),
          collection: formData.collection,
          attributes:
            Object.keys(attributesRecord).length > 0
              ? attributesRecord
              : undefined,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        const mintId = data.mintAddress || data.tempMintId;
        const typeNote = data.isTemporary
          ? "\n\n⚠️  This is a temporary local ID.\nFor real Solana NFTs, follow ON_CHAIN_MINTING_GUIDE.md"
          : "\n\n✅ Real Solana token minted!";

        alert(`✨ NFT Created!\n\nMint Address: ${mintId}${typeNote}`);
        setFormData({
          name: "",
          description: "",
          imageUrl: "",
          collection: "general",
        });
        setAttributes([]);
        setPreview(null);
        router.push("/explore");
      } else {
        // Show detailed validation errors if available
        if (data.details && Array.isArray(data.details)) {
          const errorMessages = data.details
            .map((issue: any) => {
              const field = issue.path?.join(".") || "unknown";
              return `${field}: ${issue.message}`;
            })
            .join("\n");
          setError(`Validation Issues:\n${errorMessages}`);
        } else {
          setError(data.error || "Failed to mint NFT");
        }
      }
    } catch (err) {
      setError("Error minting NFT. Make sure the backend is running.");
      console.error(err);
    } finally {
      setMinting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {!publicKey ? (
          <div className="bg-white rounded-lg shadow-lg p-8 text-center">
            <p className="text-lg text-gray-600 mb-4">
              Please connect your wallet to mint an NFT
            </p>
            <p className="text-sm text-gray-500">
              Use the Connect button in the header to link your Solana wallet
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Form */}
            <div className="bg-white rounded-lg shadow-lg p-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                Mint Your NFT
              </h1>

              {/* Info Box */}
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-900">
                  <span className="font-semibold">💡 Temporary Minting:</span>{" "}
                  Currently creating local NFTs.
                  <span className="line-break"></span>
                  For real Solana tokens, follow the{" "}
                  <span className="font-mono text-xs">
                    ON_CHAIN_MINTING_GUIDE.md
                  </span>
                </p>
              </div>

              <form onSubmit={handleMint} className="space-y-6">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    NFT Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g., Meow Warrior #42"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                    required
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Describe your NFT..."
                    rows={4}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  />
                </div>

                {/* Image URL */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Image URL
                  </label>
                  <input
                    type="url"
                    name="imageUrl"
                    value={formData.imageUrl}
                    onChange={handleInputChange}
                    placeholder="https://example.com/image.png"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Use Irys/Arweave URLs or public image URLs
                  </p>
                </div>

                {/* Collection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Collection / Category
                  </label>
                  <select
                    name="collection"
                    value={formData.collection}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  >
                    <option value="general">General Art</option>
                    <option value="tea_art">Tea Art</option>
                    <option value="gaming">Gaming Assets</option>
                    <option value="music">Music</option>
                    <option value="art">Digital Art</option>
                    <option value="other">Other</option>
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    Choose a category for better organization and filtering
                  </p>
                </div>

                {/* Suggested Attributes Section */}
                {suggestedAttributes.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      💡 Suggested Attributes for {formData.collection}
                    </label>
                    <div className="space-y-3">
                      {suggestedAttributes.map(
                        (preset: AttributePreset, idx: number) => (
                          <div
                            key={idx}
                            className="p-3 bg-blue-50 border border-blue-200 rounded-lg"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <p className="text-sm font-semibold text-blue-900">
                                  {preset.trait_type}
                                </p>
                                {preset.description && (
                                  <p className="text-xs text-blue-700">
                                    {preset.description}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {preset.suggestedValues.map(
                                (value: string, vIdx: number) => (
                                  <button
                                    key={vIdx}
                                    type="button"
                                    onClick={() =>
                                      addSuggestedAttribute(
                                        preset.trait_type,
                                        value,
                                      )
                                    }
                                    className="px-3 py-1 text-xs bg-white border border-blue-300 text-blue-700 rounded hover:bg-blue-100 transition"
                                  >
                                    + {value}
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

                {/* Attributes */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Attributes (Optional)
                  </label>

                  {/* Attribute List */}
                  {attributes.length > 0 && (
                    <div className="mb-4 space-y-2">
                      {attributes.map((attr, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border border-gray-200"
                        >
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              {attr.trait_type}
                            </p>
                            <p className="text-xs text-gray-600">
                              {attr.value}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeAttribute(idx)}
                            className="text-red-500 hover:text-red-700 font-semibold"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Custom Attribute Form */}
                  <div className="space-y-2 border-t pt-3">
                    <p className="text-xs text-gray-600 font-semibold">
                      Or add custom attributes
                    </p>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Trait Type (e.g., Rarity, Level, Class)
                      </label>
                      <input
                        type="text"
                        value={attributeInput.trait_type}
                        onChange={(e) =>
                          handleAttributeInputChange(
                            "trait_type",
                            e.target.value,
                          )
                        }
                        placeholder="e.g., Rarity"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                        onKeyPress={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addAttribute();
                          }
                        }}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Trait Value (e.g., Legendary, 42, Warrior)
                      </label>
                      <input
                        type="text"
                        value={attributeInput.value}
                        onChange={(e) =>
                          handleAttributeInputChange("value", e.target.value)
                        }
                        placeholder="e.g., Legendary"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                        onKeyPress={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addAttribute();
                          }
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={addAttribute}
                      disabled={
                        !attributeInput.trait_type.trim() ||
                        !attributeInput.value.trim()
                      }
                      className="w-full px-3 py-2 border border-purple-600 text-purple-600 rounded-lg text-sm font-semibold hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      + Add Custom Attribute
                    </button>
                  </div>

                  <p className="text-xs text-gray-500 mt-2">
                    {attributes.length === 0
                      ? "No attributes added yet"
                      : `${attributes.length} attribute${attributes.length !== 1 ? "s" : ""} added`}
                  </p>
                </div>

                {/* Error */}
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg whitespace-pre-wrap text-sm">
                    <span className="font-semibold">❌ </span>
                    {error}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={minting || !formData.name.trim()}
                  className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:bg-gray-400 transition"
                >
                  {minting ? "⏳ Minting..." : "✨ Mint NFT"}
                </button>
              </form>
            </div>

            {/* Preview */}
            <div>
              <div className="bg-white rounded-lg shadow-lg overflow-hidden sticky top-20">
                <div className="p-8">
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">
                    Preview
                  </h2>

                  {/* Image Preview */}
                  {preview && !imageLoadError ? (
                    <div className="mb-6">
                      <div className="relative w-full aspect-square bg-gray-200 rounded-lg overflow-hidden">
                        <img
                          src={preview}
                          alt="NFT Preview"
                          className="w-full h-full object-cover"
                          onError={() => setImageLoadError(true)}
                          style={{ aspectRatio: "1/1" }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="w-full aspect-square bg-gradient-to-br from-purple-200 to-pink-200 rounded-lg flex items-center justify-center mb-6 text-gray-500 text-center px-4">
                      {imageLoadError ? "❌ Failed to load image" : "No image"}
                    </div>
                  )}

                  {/* Preview Details */}
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-gray-600">Name</p>
                      <p className="text-lg font-semibold text-gray-900">
                        {formData.name || "Your NFT"}
                      </p>
                    </div>

                    {formData.description && (
                      <div>
                        <p className="text-sm text-gray-600">Description</p>
                        <p className="text-gray-700">{formData.description}</p>
                      </div>
                    )}

                    <div>
                      <p className="text-sm text-gray-600">Owner</p>
                      <p className="text-xs font-mono text-gray-700 break-all">
                        {publicKey.toString().slice(0, 8)}...
                        {publicKey.toString().slice(-8)}
                      </p>
                    </div>

                    {attributes.length > 0 && (
                      <div>
                        <p className="text-sm text-gray-600">Attributes</p>
                        <div className="mt-2 space-y-2">
                          {attributes.map((attr, idx) => (
                            <div
                              key={idx}
                              className="text-xs bg-gray-100 px-3 py-2 rounded"
                            >
                              <span className="font-semibold">
                                {attr.trait_type}:
                              </span>{" "}
                              {attr.value}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
