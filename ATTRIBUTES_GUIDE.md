# 📊 NFT Attributes & Filtering System

Complete guide to the attributes system and how to implement filtering.

---

## Current Attributes Schema

All NFTs in the marketplace have these standardized attributes:

### Tea Art Category
```json
{
  "category": "tea_art",          // Market category
  "type": "black_tea",            // Tea type
  "flavor": "bergamot",           // Flavor profile
  "temperature": "hot",           // Serving temperature
  "origin": "britain",            // Geographic origin
  "rarity": "common"              // Rarity tier
}
```

### Standard Values by Field

**Category:**
- `tea_art` - Tea-themed NFTs (current)
- `gaming` - Gaming assets (future)
- `art` - Digital art (future)
- `merch` - Merchandise (future)

**Type (Tea):**
- `black_tea` - Traditional black tea
- `green_tea` - Green tea
- `oolong` - Oolong tea
- `herbal` - Herbal blends
- `pu_erh` - Pu-erh tea

**Flavor:**
- `bergamot`, `mint`, `chamomile`, `lemon`, `matcha`, `cardamom`, `hibiscus`, `orange`, `honey`, `zattar`
- Add more as needed

**Temperature:**
- `hot` - Served hot
- `cold` - Served cold
- `iced` - Served iced (variations of cold)

**Origin:**
- `britain`, `india`, `japan`, `china`, `egypt`, `middle_east`, `africa`, `usa`, `europe`

**Rarity:**
- `common` - Most abundant
- `rare` - Less common
- `epic` - Very rare
- `legendary` - Rarest

---

## Using Attributes in Database Queries

### Get All NFTs by Type

```typescript
// backend/src/services/nft.service.ts

// Get all black tea NFTs
async getByTeaType(teaType: string) {
  const nfts = await this.prisma.nFT.findMany({
    where: {
      attributes: {
        path: ['type'],           // Search in attributes object
        equals: teaType,
      }
    }
  });
  return nfts;
}
```

### Get NFTs by Multiple Filters

```typescript
// Get legendary hot black teas from Asia
async getFilteredNFTs(filters: {
  teaType?: string;
  flavor?: string;
  temperature?: string;
  rarity?: string;
  origin?: string;
}) {
  const where: any = {};
  
  if (filters.teaType) {
    where.attributes = {
      path: ['type'],
      equals: filters.teaType
    };
  }
  
  if (filters.rarity) {
    where.attributes = {
      ...where.attributes,
      path: ['rarity'],
      equals: filters.rarity
    };
  }
  
  // Continue for other filters...
  
  return this.prisma.nFT.findMany({ where });
}
```

---

## Frontend: Displaying & Filtering

### Show Attributes on NFT Card

```typescript
// frontend/app/components/NFTCard.tsx

interface NFTCardProps {
  nft: {
    id: string;
    name: string;
    image?: string;
    attributes?: Record<string, any>;
    // ... other fields
  };
}

export default function NFTCard({ nft }: NFTCardProps) {
  return (
    <div className="card">
      {/* Image */}
      {nft.image && (
        <img src={nft.image} alt={nft.name} className="w-full h-48 object-cover" />
      )}
      
      {/* Name */}
      <h3 className="text-lg font-bold">{nft.name}</h3>
      
      {/* Attributes Tags */}
      {nft.attributes && (
        <div className="flex flex-wrap gap-2 mt-2">
          {Object.entries(nft.attributes).map(([key, value]) => (
            <span
              key={key}
              className="px-2 py-1 text-xs bg-purple-100 text-purple-800 rounded"
            >
              {key}: {String(value)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
```

### Color-Coded Rarity

```typescript
function getRarityColor(rarity: string): string {
  const colors: Record<string, string> = {
    common: "bg-gray-100 text-gray-800",
    rare: "bg-blue-100 text-blue-800",
    epic: "bg-purple-100 text-purple-800",
    legendary: "bg-yellow-100 text-yellow-800"
  };
  return colors[rarity] || "bg-gray-100 text-gray-800";
}

<span className={`px-3 py-1 rounded font-semibold ${getRarityColor(nft.attributes.rarity)}`}>
  ⭐ {nft.attributes.rarity.toUpperCase()}
</span>
```

---

## Implementing Filters on Explore Page

### Step 1: Add Filter UI

```typescript
// frontend/app/explore/page.tsx

"use client";

import { useState, useEffect } from "react";
import NFTCard from "../components/NFTCard";

interface FilterOptions {
  teaType?: string;
  flavor?: string;
  temperature?: string;
  rarity?: string;
  origin?: string;
}

export default function ExplorePage() {
  const [nfts, setNfts] = useState<any[]>([]);
  const [filters, setFilters] = useState<FilterOptions>({});
  const [loading, setLoading] = useState(false);

  // Fetch NFTs with current filters
  useEffect(() => {
    fetchNFTs();
  }, [filters]);

  const fetchNFTs = async () => {
    setLoading(true);
    try {
      // Build query string from filters
      const params = new URLSearchParams();
      if (filters.teaType) params.append("type", filters.teaType);
      if (filters.flavor) params.append("flavor", filters.flavor);
      if (filters.temperature) params.append("temperature", filters.temperature);
      if (filters.rarity) params.append("rarity", filters.rarity);
      if (filters.origin) params.append("origin", filters.origin);

      const response = await fetch(
        `http://localhost:8080/api/nfts?${params.toString()}`
      );
      const data = await response.json();
      setNfts(data.data.nfts);
    } catch (error) {
      console.error("Failed to fetch NFTs:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Explore NFTs</h1>

      {/* Filter Sidebar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-6">
          <h3 className="text-lg font-semibold">Filters</h3>

          {/* Tea Type Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Tea Type</label>
            <select
              value={filters.teaType || ""}
              onChange={(e) =>
                setFilters({ ...filters, teaType: e.target.value || undefined })
              }
              className="w-full p-2 border border-gray-300 rounded"
            >
              <option value="">All Types</option>
              <option value="black_tea">Black Tea</option>
              <option value="green_tea">Green Tea</option>
              <option value="oolong">Oolong</option>
              <option value="herbal">Herbal</option>
            </select>
          </div>

          {/* Temperature Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Temperature</label>
            <select
              value={filters.temperature || ""}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  temperature: e.target.value || undefined,
                })
              }
              className="w-full p-2 border border-gray-300 rounded"
            >
              <option value="">All</option>
              <option value="hot">Hot</option>
              <option value="cold">Cold</option>
              <option value="iced">Iced</option>
            </select>
          </div>

          {/* Rarity Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Rarity</label>
            <select
              value={filters.rarity || ""}
              onChange={(e) =>
                setFilters({ ...filters, rarity: e.target.value || undefined })
              }
              className="w-full p-2 border border-gray-300 rounded"
            >
              <option value="">All Rarities</option>
              <option value="common">Common</option>
              <option value="rare">Rare</option>
              <option value="epic">Epic</option>
              <option value="legendary">Legendary</option>
            </select>
          </div>

          {/* Origin Filter */}
          <div>
            <label className="block text-sm font-medium mb-2">Origin</label>
            <select
              value={filters.origin || ""}
              onChange={(e) =>
                setFilters({ ...filters, origin: e.target.value || undefined })
              }
              className="w-full p-2 border border-gray-300 rounded"
            >
              <option value="">All Origins</option>
              <option value="britain">Britain</option>
              <option value="india">India</option>
              <option value="japan">Japan</option>
              <option value="china">China</option>
              <option value="middle_east">Middle East</option>
            </select>
          </div>

          {/* Clear Filters Button */}
          <button
            onClick={() => setFilters({})}
            className="w-full px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
          >
            Clear Filters
          </button>
        </div>

        {/* NFT Grid */}
        <div className="md:col-span-3">
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : nfts.length === 0 ? (
            <div className="text-center py-8">No NFTs found</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {nfts.map((nft) => (
                <NFTCard key={nft.id} nft={nft} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

### Step 2: Add Backend Filter Endpoint

```typescript
// backend/src/routes/index.ts

// Add to existing NFT routes
router.get("/api/nfts", async (req: Request, res: Response) => {
  try {
    const { type, flavor, temperature, rarity, origin } = req.query;
    
    // Build filter object
    const where: any = {};
    
    // This is simplified - Prisma JSON filtering varies by database
    // For now, fetch all and filter in memory:
    
    const allNFTs = await prisma.nFT.findMany();
    
    let filtered = allNFTs;
    
    if (type) filtered = filtered.filter(n => n.attributes?.type === type);
    if (flavor) filtered = filtered.filter(n => n.attributes?.flavor === flavor);
    if (temperature) filtered = filtered.filter(n => n.attributes?.temperature === temperature);
    if (rarity) filtered = filtered.filter(n => n.attributes?.rarity === rarity);
    if (origin) filtered = filtered.filter(n => n.attributes?.origin === origin);
    
    res.json({
      success: true,
      data: {
        nfts: filtered,
        count: filtered.length,
        filters: { type, flavor, temperature, rarity, origin }
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});
```

---

## Adding New Attributes

### Step 1: Define New Attribute Type

```typescript
// Add to seed file or when creating NFT
const newNFT = await prisma.nFT.create({
  data: {
    // ... existing fields
    attributes: {
      category: "gaming",              // New category
      game: "RPG_Fantasy",             // New field
      item_type: "sword",              // New field
      rarity: "legendary",
      level: "50",                     // New numeric field
      power: "1000"                    // New numeric field
    }
  }
});
```

### Step 2: Update Frontend Filters

Add new filters to the Explore page component as shown above.

### Step 3: Document in README

Update this file with new attribute values so everyone knows what's available.

---

## Attribute Validation Schema (Future: Zod)

```typescript
// backend/src/validators/attributes.ts
import { z } from "zod";

export const TeaAttributesSchema = z.object({
  category: z.literal("tea_art"),
  type: z.enum(["black_tea", "green_tea", "oolong", "herbal", "pu_erh"]),
  flavor: z.string().min(1).max(30),
  temperature: z.enum(["hot", "cold", "iced"]),
  origin: z.string().min(1).max(50),
  rarity: z.enum(["common", "rare", "epic", "legendary"]),
});

export const GamingAttributesSchema = z.object({
  category: z.literal("gaming"),
  game: z.string(),
  item_type: z.string(),
  rarity: z.enum(["common", "rare", "epic", "legendary"]),
  level: z.number().positive(),
  power: z.number().positive(),
});

export const NFTAttributesSchema = z.union([
  TeaAttributesSchema,
  GamingAttributesSchema,
  // Add more as categories expand
]);

export type TeaAttributes = z.infer<typeof TeaAttributesSchema>;
export type GamingAttributes = z.infer<typeof GamingAttributesSchema>;
export type NFTAttributes = z.infer<typeof NFTAttributesSchema>;
```

---

## Future: Advanced Filtering

### Range Filtering (Price, Level, etc)
```
min-price: 1
max-price: 10
```

### Multi-Select
```
flavors: bergamot,mint,matcha
origins: japan,china
```

### Search with Attributes
```
search: "legendary black tea from japan"
```

### Sorting
```
sort: price_asc | price_desc | rarity | newest
```

---

**Last Updated:** April 20, 2026  
**Status:** ✅ Schema Finalized, Filtering Ready for Implementation
