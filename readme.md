## Local Development Notes

``` sh
The local Solana test validator does not persist state between restarts.
To reset both chain and database together:

    make reset

This wipes the ledger, resets the DB, redeploys the program,
and re-seeds three sample NFTs. Chain and database are always in sync.

To resume without wiping state:

    make resume

---

# Purple Mango — NFT Marketplace (local dev)

This repository contains a full-stack NFT marketplace built on Solana with:
- Anchor (Rust) program
- Indexer & API server (Go + Gin + GORM)
- Frontend (Next.js + React + Tailwind)
- Local Postgres database (Docker)

This README documents how to set up the project locally, the key scripts, the backend/indexer and frontend surface area, and the user journey.

## Quick Prerequisites

- Rust + Anchor CLI (for program build & deploy)
- Go 1.22+
- Node.js (v18+ recommended)
- Docker & Docker Compose (for Postgres in development)
- Solana CLI (for local validator)
- Browser with Phantom or similar wallet extension

## Quickstart (local)

1. Start the local validator and dev stack (the repository includes `start-local.sh`):

```bash
./start-local.sh
```

This script ensures the local validator, backend (indexer + API), and frontend are started and logs are available under `.local-dev/logs`.

2. Reset the dev environment (wipe chain + DB + reseed sample NFTs):

```bash
make reset
```

3. If you need only to resume services without wipe:

```bash
make resume
```

4. Manual start commands (if you prefer):

Backend / Indexer (two processes):

```bash
cd backend
go run ./cmd/api           # API server (port 8080)
go run ./cmd/indexer       # Indexer (subscribes to program logs)
```

Frontend:

```bash
cd frontend
npm install
npm run dev                # runs on :3000
```

Or build production frontend:

```bash
npm run build
npm run start
```

Database (Docker compose snippet):

```bash
docker compose up -d postgres
```

Environment variables (example `.env` keys used by local stack):

```
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_SOLANA_RPC_URL=http://127.0.0.1:8899
METADATA_STORAGE_PROVIDER=local|ipfs|pinata
IPFS_API_URL=...
PINATA_JWT=...
```

## What’s included (high-level)

- `programs/solana_nft_marketplace` — Anchor program (Rust) implementing marketplace instructions and emitting events (NFTListed, NFTSold, ListingCancelled, NFTMinted, ...).
- `backend/` — Go code: API server + indexer. Two binaries are available (`cmd/api` and `cmd/indexer`). Uses GORM + Postgres.
- `frontend/` — Next.js app with App Router. Pages/components include Explore, NFT detail, Mint, Submit, Portfolio, Activity, admin/Recovery, and shared UI.
- `solana_nft_marketplace/` — Anchor project and scripts for deploy/mint samples.

## Backend / Indexer overview

- Indexer: connects to Solana RPC + WS, decodes Anchor events, and persists to Postgres. Handlers write `NFTListed`, `NFTSold`, `ListingCancelled`, `NFTMinted` to DB and also log raw `EventLog` entries.
- API server: exposes endpoints used by the frontend (Examples below). It enriches listings with NFT metadata and serves aggregated stats.

## API Documentation

The backend now ships with generated Swagger/OpenAPI docs via `swaggo/swag`.

- Swagger UI: `http://localhost:8080/swagger/index.html`
- Raw spec: `http://localhost:8080/swagger/doc.json`
- Generated docs live in `backend/docs/` and are kept in sync from handler annotations in the Go API.

The docs include the main marketplace routes, AI mint helpers, and admin recovery/reconciliation endpoints.

Key endpoints (examples):

- `GET /listings` — active listings (supports `limit`, `offset`, `type`, `sort`)
- `GET /listings/:mint` — single listing
- `GET /nfts/:mint` — NFT detail (includes `nft.metadata`, `listing`, `sales`)
- `GET /sales` — recent sales history
- `GET /events` — raw event logs (useful for cancelled events)
- `GET /portfolio/:wallet` — user portfolio
- `GET /stats` — platform stats (`active_listings`, `total_sales`, `total_volume`)

Admin endpoints (local only):

- `POST /admin/scan-recovery` — find potential recoveries
- `POST /admin/sync` — manual reconciliation

## Solana program notes

- Program ID used in local dev: Dn1rNLeSKJqJba5rqRmDKhpJLFt3NUuk3ZCx3FYnTWRS
- Events emitted: `NFTListed`, `NFTSold`, `ListingCancelled`, `NFTMinted`, plus auction events if enabled.
- Royalties: royalty bps are read from Metaplex metadata (seller_fee_basis_points) at sale time. The Anchor program currently sets a default royalty in the mint flow (configured in program), which shows as `5%` in the UI for sample mints.

## Frontend pages & features

- `/explore` — Browse and filter listings (filters: `collectible`, `membership`, `license` — backend supports `type` filter; ensure `utilityType` is set during mint to appear in filters). Sorting: `recent`, `price_asc`, `price_desc`.
- `/nft/[mint]` — NFT detail page (shows image, prompt, source, royalty, utility, attributes, list/buy/cancel actions).
- `/mint` — Mint flow (AI-assisted and manual paths).
- `/submit` — Register an existing on-chain mint to the marketplace registry and optionally list it.
- `/portfolio` — Wallet-owned NFTs, active listings, and purchase history.
- `/activity` — Timeline of events (listings, sales, cancellations). Uses `/events` for cancellations.
- `/admin/recovery` — Admin tools for local recovery and reconciliation (optional to remove if you prefer resets only).

## Image Generation

The backend generates images via a tiered fallback system:

1. **Pollinations API** (primary): Uses `https://image.pollinations.ai` with `model=flux` for high-quality Flux images. Prompt is enhanced with styling guidance ("vibrant high-quality digital art illustration of {prompt}, featuring neon purple and bright orange accents, ..."). Each request includes a random seed to encourage variation on regeneration.

2. **SVG Fallback** (when Pollinations unavailable or rate-limited): Returns a professional gradient SVG with the prompt text overlaid. The SVG features Purple Mango branding and is perfect for local development and demos.

**Configuration:**
- Set `IMAGE_GENERATION_URL_TEMPLATE` to override the default Pollinations endpoint (e.g., for a self-hosted Flux/ComfyUI instance).
- If not set, defaults to: `https://image.pollinations.ai/prompt/{prompt}?width=1024&height=1024&model=flux&nologo=true`

**Rate limits:** Pollinations enforces per-IP rate limits on the free tier. If you hit limits locally (HTTP 402), deploy to a cloud server with a different IP, or set up a self-hosted Flux/ComfyUI endpoint.

## User journey (quick)

1. Create a wallet (Phantom) and fund it with test SOL:

```bash
solana airdrop 2 <WALLET_PUBKEY> --url http://127.0.0.1:8899
```

2. Open the frontend (`http://localhost:3000`) and `Connect Wallet`.
3. Explore listings on `/explore`, use the filters and sorting to find NFTs.
4. View an NFT detail (`/nft/:mint`) — see royalty, utility, attributes. Click `List for Sale` or `Buy` and follow the wallet prompts.
5. To mint via AI: go to `/mint/ai`, enter prompt, generate image/metadata, then mint. During mint choose `utilityType` (collectible/membership/license) and `supply` (1 or editions) as desired.
6. After listing or buying, portfolio and activity will update; some flows use SWR `mutate()` to refresh caches automatically.

## Data model notes

- NFTs are stored in a `MintRegistry` table with fields: `MintAddress`, `OwnerWallet`, `UtilityType`, `MetadataURI`, `ImageURI`, `Status`.
- Listings are stored in `nft_listings` (active/inactive), sales in `nft_sales`, and event logs in `event_logs`.

## Development tips & debugging

- Logs: local logs are under `.local-dev/logs/backend.log` for backend/indexer events.
- If Activity doesn't show a cancelled event, query `/events?event_name=ListingCancelled` — the indexer writes those raw events and the API surfaces them.
- If frontend shows stale data, trigger SWR revalidation or check that the `mutate()` key matches the cache key (e.g., `['/portfolio', wallet]`).

## Future features (roadmap)

- Auctions (on-chain auctions with auto-settle)
- Collections UI + Floor tracking
- Compressed NFTs (cNFT) support for bulk drops
- Improved license enforcement + on-platform license contracts
- Off-chain access control for `membership` NFTs
- Swap/offer marketplace features
- Add an FAQ modal on the NFT detail page that explains `royalty`, `utilityType`, and `attributes` to end users.
- Make the `/admin/recovery` link optional behind a dev flag or remove it from the header.

## Contributing

- Follow the code style in existing files. Keep changes minimal and focused.
- Run `make reset` only when you intend to wipe local data.

---

On devnet/mainnet this is not an issue — the chain never resets
and the indexer maintains sync automatically.
```