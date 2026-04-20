/**
 * Attribute presets for different NFT collections/categories
 * Suggests common traits and their possible values for each category
 */

export interface AttributePreset {
  trait_type: string;
  suggestedValues: string[];
  description?: string;
}

export const attributePresets: Record<string, AttributePreset[]> = {
  gaming: [
    {
      trait_type: "Class",
      suggestedValues: ["Warrior", "Mage", "Rogue", "Paladin", "Ranger", "Druid"],
      description: "Character class or role",
    },
    {
      trait_type: "Level",
      suggestedValues: ["1", "5", "10", "20", "50", "100"],
      description: "Character or item level",
    },
    {
      trait_type: "Rarity",
      suggestedValues: ["Common", "Uncommon", "Rare", "Epic", "Legendary"],
      description: "Rarity tier",
    },
    {
      trait_type: "Element",
      suggestedValues: ["Fire", "Water", "Earth", "Air", "Lightning", "Ice", "Nature"],
      description: "Elemental type",
    },
    {
      trait_type: "Weapon",
      suggestedValues: ["Sword", "Bow", "Staff", "Axe", "Hammer", "Dagger", "Wand"],
      description: "Weapon type",
    },
    {
      trait_type: "Power",
      suggestedValues: ["10", "25", "50", "100", "250", "500"],
      description: "Power or attack value",
    },
  ],

  tea_art: [
    {
      trait_type: "Type",
      suggestedValues: ["Black Tea", "Green Tea", "White Tea", "Oolong", "Herbal", "Pu-erh"],
      description: "Tea type",
    },
    {
      trait_type: "Flavor",
      suggestedValues: ["Bergamot", "Mint", "Chamomile", "Matcha", "Jasmine", "Rose", "Lemon"],
      description: "Primary flavor profile",
    },
    {
      trait_type: "Temperature",
      suggestedValues: ["Hot", "Warm", "Cold", "Iced"],
      description: "Serving temperature",
    },
    {
      trait_type: "Origin",
      suggestedValues: ["China", "India", "Japan", "Sri Lanka", "Kenya", "Vietnam", "Taiwan"],
      description: "Geographic origin",
    },
    {
      trait_type: "Grade",
      suggestedValues: ["Premium", "First", "Second", "Third", "Common"],
      description: "Quality grade",
    },
    {
      trait_type: "Rarity",
      suggestedValues: ["Common", "Rare", "Epic", "Legendary"],
      description: "Rarity tier",
    },
  ],

  music: [
    {
      trait_type: "Genre",
      suggestedValues: ["Electronic", "Hip-Hop", "Jazz", "Classical", "Rock", "Pop", "Ambient"],
      description: "Music genre",
    },
    {
      trait_type: "BPM",
      suggestedValues: ["80", "100", "120", "140", "160", "180"],
      description: "Beats per minute",
    },
    {
      trait_type: "Key",
      suggestedValues: ["C", "D", "E", "F", "G", "A", "B", "Cm", "Dm", "Em"],
      description: "Musical key",
    },
    {
      trait_type: "Duration",
      suggestedValues: ["Short (<2min)", "Medium (2-5min)", "Long (5-10min)", "Extended (>10min)"],
      description: "Track duration",
    },
    {
      trait_type: "Artist Role",
      suggestedValues: ["Producer", "Vocalist", "Composer", "Instrumentalist", "DJ", "Remixer"],
      description: "Role in creation",
    },
    {
      trait_type: "Rarity",
      suggestedValues: ["Common", "Rare", "Epic", "Legendary"],
      description: "Rarity tier",
    },
  ],

  art: [
    {
      trait_type: "Medium",
      suggestedValues: ["Digital Painting", "3D Art", "Vector", "Photography", "Generative", "Mixed Media"],
      description: "Art medium or technique",
    },
    {
      trait_type: "Style",
      suggestedValues: ["Abstract", "Realism", "Surrealism", "Impressionism", "Cubism", "Modern"],
      description: "Artistic style",
    },
    {
      trait_type: "Mood",
      suggestedValues: ["Vibrant", "Dark", "Serene", "Chaotic", "Melancholic", "Energetic"],
      description: "Emotional tone",
    },
    {
      trait_type: "Series",
      suggestedValues: ["Series A", "Series B", "Limited Edition", "One-of-One"],
      description: "Series or collection name",
    },
    {
      trait_type: "Edition",
      suggestedValues: ["1/1", "1/10", "1/100", "Open Edition"],
      description: "Edition number",
    },
    {
      trait_type: "Rarity",
      suggestedValues: ["Common", "Rare", "Epic", "Legendary"],
      description: "Rarity tier",
    },
  ],

  general: [
    {
      trait_type: "Rarity",
      suggestedValues: ["Common", "Uncommon", "Rare", "Epic", "Legendary"],
      description: "Rarity tier",
    },
    {
      trait_type: "Edition",
      suggestedValues: ["1/1", "1/10", "1/100", "Open"],
      description: "Edition or copy number",
    },
    {
      trait_type: "Year",
      suggestedValues: ["2024", "2025", "2026"],
      description: "Creation year",
    },
    {
      trait_type: "Creator",
      suggestedValues: [""],
      description: "Creator or artist name",
    },
  ],

  other: [],
};

/**
 * Get attribute presets for a specific collection type
 */
export function getPresetsForCollection(collection: string): AttributePreset[] {
  return attributePresets[collection] || attributePresets.general;
}

/**
 * Get all available collections with presets
 */
export function getCollectionsWithPresets(): string[] {
  return Object.keys(attributePresets);
}
