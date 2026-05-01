# Purple Mango — Frontend Master Plan
**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Solana Wallet Adapter · SWR  
**Theme:** AI-powered creator marketplace — phygital merch + utility NFTs  
**Backend:** Go API at localhost:8080  
**AI:** Ollama (local) → Hugging Face (future)

---

## Visual Identity

### Name & Tagline
- **Name:** Purple Mango
- **Tagline:** "Design it. Mint it. Own it forever."

### Color Palette
```
Primary:     #7C3AED  (purple — ownership, creativity)
Secondary:   #F59E0B  (mango amber — warmth, energy)
Background:  #0F0A1A  (deep dark purple-black)
Surface:     #1A1030  (card backgrounds)
Border:      #2D1F4E  (subtle purple borders)
Text:        #F8F4FF  (off-white)
Muted:       #9585B8  (secondary text)
Success:     #10B981  (green — confirmed sales)
```

### Typography
```
Headings:  Syne (bold, geometric — feels creative and modern)
Body:      Inter (clean, readable)
Mono:      JetBrains Mono (wallet addresses, tx hashes)
```

### Design Language
- Dark theme always (no light mode toggle needed for MVP)
- Cards with subtle purple gradient borders on hover
- Mango amber as the CTA color (buy buttons, mint buttons)
- Rounded corners: `rounded-2xl` on cards, `rounded-full` on pills
- Subtle grain texture on hero background (CSS only, no image)
- NFT utility type shown as colored pill badges:
  - Collectible → purple pill
  - Membership → amber pill  
  - License → teal pill

---

## App Router Structure

```
app/
  layout.tsx                    — root layout, wallet provider, fonts
  globals.css                   — tailwind + CSS variables
  providers.tsx                 — WalletContextProvider + SWR config

  page.tsx                      — / welcome (home)
  
  explore/
    page.tsx                    — /explore all NFTs
    loading.tsx                 — skeleton grid
  
  nft/
    [mint]/
      page.tsx                  — /nft/:mint detail
      loading.tsx               — skeleton detail
  
  mint/
    page.tsx                    — /mint landing (choose type)
    ai/
      page.tsx                  — /mint/ai AI-assisted mint
    manual/
      page.tsx                  — /mint/manual standard mint
  
  submit/
    page.tsx                    — /submit existing NFT
  
  portfolio/
    page.tsx                    — /portfolio (wallet required)
  
  activity/
    page.tsx                    — /activity live indexer feed
  
  collections/
    page.tsx                    — /collections list
    [id]/
      page.tsx                  — /collections/:id

components/
  layout/
    Header.tsx                  — nav + wallet button
    Footer.tsx                  — minimal footer
    PageWrapper.tsx             — consistent padding/max-width

  nft/
    NFTCard.tsx                 — reusable card component
    NFTGrid.tsx                 — responsive grid with pagination
    NFTDetail.tsx               — full detail view
    TransferHistory.tsx         — timeline of on-chain transfers
    UtilityBadge.tsx            — collectible/membership/license pill
    PriceDisplay.tsx            — lamports → SOL → USD display

  market/
    BuyModal.tsx                — fee breakdown + confirm
    ListModal.tsx               — set price + approve escrow
    
  mint/
    MintTypeSelector.tsx        — choose AI or manual
    AIMintFlow.tsx              — prompt → generate → preview → mint
    ManualMintForm.tsx          — name + description + image URL
    OllamaStatus.tsx            — shows if local AI is available

  activity/
    ActivityFeed.tsx            — live event ticker
    ActivityRow.tsx             — single event row

  wallet/
    WalletButton.tsx            — connect/disconnect
    WalletModal.tsx             — adapter selection

  ui/
    Button.tsx                  — variants: primary/secondary/ghost
    Modal.tsx                   — base modal wrapper
    Skeleton.tsx                — loading skeleton base
    Badge.tsx                   — pill badge component
    Input.tsx                   — styled input
    Textarea.tsx                — styled textarea

lib/
  api.ts                        — typed fetch wrappers for Go API
  solana.ts                     — transaction building helpers
  ollama.ts                     — local AI client
  utils.ts                      — lamports↔SOL, address truncation
  constants.ts                  — program ID, RPC URL, API base URL

hooks/
  useListings.ts                — SWR: GET /listings
  useNFT.ts                     — SWR: GET /nfts/:mint
  usePortfolio.ts               — SWR: GET /portfolio/:wallet
  useActivity.ts                — SWR: GET /sales + polling
  useStats.ts                   — SWR: GET /stats
  useOllama.ts                  — check Ollama health + generate
```

---

## Page by Page Plan

---

### 1. Home Page `/`

**Purpose:** Welcome, show featured NFTs, communicate what Purple Mango is.

**Sections:**
1. **Hero** — tagline + animated gradient background + two CTAs
   - "Explore Market" → /explore
   - "Create with AI" → /mint/ai
2. **Live Stats Bar** — pulls from `GET /stats`
   - Active listings | Total sales | Total volume (SOL)
3. **Featured NFTs** — two cards
   - Highest priced active listing (from `GET /listings?limit=1&sort=price_desc`)
   - Most recently listed (from `GET /listings?limit=1&sort=recent`)
   - If none: two random from all NFTs
4. **"How it works"** — three steps
   - Design with AI → Mint on Solana → Earn royalties forever
5. **Live Activity Ticker** — last 5 sales from `GET /sales?limit=5`
6. **CTA Banner** — "Ready to create?" → /mint

**Data fetching:** Server component for stats + featured (SEO), client for live ticker (real-time).

---

### 2. Explore Page `/explore`

**Purpose:** Browse all NFTs listed on the platform.

**Features:**
- Grid of NFTCards (12 per page)
- Pagination — previous/next
- Filter pills: All | Collectible | Membership | License
- Sort: Recent | Price: Low→High | Price: High→Low
- Each card shows: image, name, mint address (truncated), price, utility badge
- "Submit an NFT" button → /submit
- Skeleton loading state

**Data:** `GET /listings?limit=12&offset=0&type=collectible`

**Component breakdown:**
```
ExplorePage (server component — initial data)
  └── NFTGrid (client component — handles filters/pagination)
        └── NFTCard × 12
              ├── image
              ├── NFT name
              ├── UtilityBadge (collectible/membership/license)
              ├── price in SOL
              └── Quick Buy button (if wallet connected)
```

---

### 3. NFT Detail Page `/nft/[mint]`

**Purpose:** Full NFT information + buy/list actions + transfer history.

**Left column:**
- Large NFT image
- UtilityBadge
- Category tags

**Right column:**
- NFT name + description
- Creator (wallet address, truncated)
- Current owner
- Attributes grid (rarity, type, edition)
- Price section:
  - If listed: price in SOL + USD estimate + Buy button
  - If owned by connected wallet: List for Sale button
  - If not listed: "Not for sale"
- Fee breakdown visible before buy confirm

**Bottom tabs:**
- Transfer History — pulls from `GET /nfts/:mint` sales array
- About Creator — links to portfolio

**Buy Flow:**
```
1. Click "Buy Now"
2. BuyModal opens — shows price breakdown
   - Item price
   - Marketplace fee (2%)
   - Creator royalty (5%)
   - Total
3. "Confirm in Wallet" → sign tx
4. POST to Go API to verify tx
5. Success state → "You own it now" + tx hash
6. Portfolio updates via SWR revalidation
```

---

### 4. Mint Page `/mint`

**Purpose:** Landing page to choose mint type.

**Two options presented as cards:**

```
┌─────────────────────┐  ┌─────────────────────┐
│  🤖 AI-Assisted     │  │  ✏️  Manual          │
│                     │  │                     │
│  Describe your idea │  │  Upload your own    │
│  let AI generate    │  │  image and metadata │
│  the art            │  │                     │
│                     │  │                     │
│  [Create with AI]   │  │  [Create Manually]  │
└─────────────────────┘  └─────────────────────┘
```

Also shows: `OllamaStatus` — green dot if local AI is running, amber if not.

---

### 5. AI Mint Page `/mint/ai`

**Purpose:** The showcase feature — prompt → generate → mint.

**Flow (step indicator at top):**

```
Step 1: Describe     Step 2: Generate     Step 3: Details     Step 4: Mint
   ●─────────────────────○─────────────────────○──────────────────○
```

**Step 1 — Describe:**
- Large textarea: "Describe your NFT idea..."
- Utility type selector: Collectible | Membership | License
- Category: Sticker | Fashion | Badge | Pet Accessory | Mug | Other
- "Generate Image" button

**Step 2 — Generate:**
- Calls `POST /api/v1/ai/generate-image` → Ollama locally
- Shows loading spinner with fun messages:
  - "Asking the mango gods..."
  - "Squeezing creativity..."
- Image preview appears
- "Regenerate" button (max 3 attempts)
- "Use this image" → Step 3

**Step 3 — Details:**
- AI auto-fills name + description (from `POST /api/v1/ai/generate-metadata`)
- User can edit both
- Set royalty % (0-10%, slider)
- Preview card — shows exactly how it will appear on marketplace

**Step 4 — Mint:**
- Shows summary of everything
- "Mint NFT" → calls Anchor `mint_nft` instruction
- Progress: Uploading metadata → Creating mint → Confirming...
- Success → redirect to `/nft/:mint`

---

### 6. Submit Existing NFT `/submit`

**Purpose:** Add an existing on-chain NFT to the marketplace.

**Form:**
- Mint address input (validates on blur — checks if real Solana pubkey)
- Token ID range: "Add multiple from same collection"
  - Start ID + End ID inputs
- "Verify on-chain" button — calls Solana RPC to confirm it exists
- On success: shows NFT preview pulled from metadata
- "Add to Marketplace" → POST /api/v1/nfts/submit

---

### 7. Portfolio Page `/portfolio`

**Purpose:** Show connected wallet's NFTs, listings, purchases, sales.

**Requires wallet connection** — if not connected shows connect prompt.

**Tabs:**
- **My NFTs** — NFTs owned by wallet (from `GET /portfolio/:wallet`)
- **Listed** — active listings by this wallet
- **Purchases** — NFTs bought
- **Sales** — NFTs sold + total earnings

**Stats row at top:**
- NFTs owned | Active listings | Total earned (SOL) | Total spent (SOL)

**Each NFT card in "My NFTs" tab shows:**
- Image + name
- "List for Sale" button if not listed
- "Cancel Listing" if listed
- Current listing price if listed

---

### 8. Activity Page `/activity`

**Purpose:** Live feed of marketplace events — powered by your indexer.

**This page is your technical showpiece.**

**Layout:**
- Header: "Live Marketplace Activity" + green pulsing dot
- Filter: All | Sales | Listings | Cancellations
- Feed of event rows, newest first

**Each row:**
```
🟢 NFTListed   │ Sunset Mug #3    │ 2.4 SOL  │ DN6B...3sh  │ 2 mins ago  │ [view tx ↗]
🔴 NFTSold     │ Purple Cat Badge │ 5.1 SOL  │ AYG...oP    │ 5 mins ago  │ [view tx ↗]
⚫ Cancelled   │ Fiesta Sticker   │ —        │ DN6B...3sh  │ 8 mins ago  │ [view tx ↗]
```

**Data:** `GET /sales` + `GET /listings` polled every 5 seconds via SWR.

**"View tx"** links to Solana Explorer for the transaction.

---

## Wallet Setup

```typescript
// app/providers.tsx
const wallets = [
  new PhantomWalletAdapter(),
  new SolflareWalletAdapter(),
  new WalletConnectWalletAdapter({
    network: WalletAdapterNetwork.Devnet,
    options: { projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID }
  }),
]
```

---

## API Integration Layer

```typescript
// lib/api.ts — all Go API calls typed
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'

export const api = {
  // Listings
  getListings: (params?) => fetch(`${API}/listings`),
  getListing:  (mint)    => fetch(`${API}/listings/${mint}`),
  
  // NFTs  
  getNFT:      (mint)    => fetch(`${API}/nfts/${mint}`),
  submitNFT:   (body)    => fetch(`${API}/nfts/submit`, POST(body)),
  
  // Portfolio
  getPortfolio: (wallet) => fetch(`${API}/portfolio/${wallet}`),
  
  // Sales + Activity
  getSales:    (params?) => fetch(`${API}/sales`),
  getStats:    ()        => fetch(`${API}/stats`),
  
  // AI (Ollama via Go backend)
  generateImage:    (prompt) => fetch(`${API}/ai/generate-image`, POST({prompt})),
  generateMetadata: (image)  => fetch(`${API}/ai/generate-metadata`, POST({image})),
}
```

---

## Ollama Integration Plan

```
Local development:
  Ollama runs on localhost:11434
  Go backend proxies requests: POST /api/v1/ai/generate-image
  Model: llava (multimodal — image + text)
         mistral (text metadata generation)

Frontend never calls Ollama directly — always via Go backend.
This keeps API keys and model logic server-side.

OllamaStatus component polls GET /api/v1/ai/health every 30s.
Shows green dot if Ollama is running, amber "AI unavailable" if not.
Manual mint always available as fallback.
```

---

## SWR Data Fetching Strategy

```typescript
// Real-time where needed, cached where not

// Explore page — revalidate every 30s (listings don't change that fast)
const { data } = useSWR('/listings', fetcher, { refreshInterval: 30_000 })

// Activity page — poll every 5s (live feel)
const { data } = useSWR('/sales', fetcher, { refreshInterval: 5_000 })

// NFT detail — revalidate on focus (catches ownership changes)
const { data } = useSWR(`/nfts/${mint}`, fetcher, { revalidateOnFocus: true })

// Stats bar — revalidate every 60s
const { data } = useSWR('/stats', fetcher, { refreshInterval: 60_000 })

// Portfolio — revalidate after any tx
const { data, mutate } = useSWR(`/portfolio/${wallet}`)
// After buy: mutate() — forces immediate refresh
```

---

## Build Order (Week by Week)

### Week 1 — Foundation
- [ ] Next.js setup with App Router
- [ ] Tailwind config with Purple Mango colors + fonts
- [ ] `providers.tsx` — wallet adapters
- [ ] `Header.tsx` — nav + wallet button
- [ ] `lib/api.ts` — typed API layer
- [ ] `lib/utils.ts` — lamports↔SOL, address truncation

### Week 2 — Core Display Pages
- [ ] Home page — hero + stats + featured NFTs
- [ ] Explore page — grid + pagination + filters
- [ ] NFT detail page — full view + transfer history
- [ ] Skeleton loading states for all pages

### Week 3 — Action Flows
- [ ] Buy flow — modal + wallet sign + API verify
- [ ] List for sale flow — price input + escrow approve
- [ ] Submit existing NFT page
- [ ] Portfolio page — all four tabs

### Week 4 — Bonus Features
- [ ] Activity page — live indexer feed
- [ ] AI Mint flow — Ollama integration
- [ ] Manual mint page
- [ ] Collections page

### Week 5 — Polish
- [ ] Mobile responsive (all pages)
- [ ] Error states (wallet not connected, API down, tx failed)
- [ ] Loading skeletons everywhere
- [ ] Connect wallet prompts where needed
- [ ] README with setup instructions

---

## Assignment Checklist Mapped to Pages

| Requirement | Page | Status |
|---|---|---|
| Welcome page with featured NFTs | `/` | Week 2 |
| Featured: highest price last 24h | `/` | Week 2 |
| Featured: available to buy | `/` | Week 2 |
| Link to Explore | `/` | Week 1 |
| Connect wallet button | Header | Week 1 |
| Explore with pagination | `/explore` | Week 2 |
| NFT image + name + token ID | `/explore` | Week 2 |
| Button to Submit NFT | `/explore` | Week 2 |
| Filters (bonus) | `/explore` | Week 4 |
| Submit NFT page | `/submit` | Week 3 |
| Range of token IDs | `/submit` | Week 3 |
| NFT detail page | `/nft/[mint]` | Week 2 |
| Image + name + token ID + description + owner | `/nft/[mint]` | Week 2 |
| Transfer history | `/nft/[mint]` | Week 2 |
| Portfolio page | `/portfolio` | Week 3 |
| List for sale | `/portfolio` + `/nft/[mint]` | Week 3 |
| Buy button | everywhere NFT appears | Week 3 |
| Phantom wallet | Header | Week 1 |
| WalletConnect mobile | Header | Week 1 |
| Mint on platform (bonus) | `/mint` | Week 4 |
| AI mint (bonus) | `/mint/ai` | Week 4 |
| API documented (bonus) | Swagger via Go | Phase 4 |
| Auctions (bonus) | future | post-MVP |