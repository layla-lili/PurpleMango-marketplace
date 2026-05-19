# Purple Mango NFT Marketplace

Local-first, full-stack Solana NFT marketplace with on-chain program, event indexer, API, and web UI.

## Table of Contents

- [Purple Mango NFT Marketplace](#purple-mango-nft-marketplace)
  - [Table of Contents](#table-of-contents)
  - [Overview](#overview)
  - [Tech Stack](#tech-stack)
  - [Repository Structure](#repository-structure)
  - [Screenshots](#screenshots)
  - [Prerequisites](#prerequisites)
  - [Quick Start](#quick-start)
  - [Environment Variables](#environment-variables)
  - [Indexer](#indexer)
    - [What it does](#what-it-does)
    - [How to run it](#how-to-run-it)
    - [Usage notes](#usage-notes)
  - [Development Commands](#development-commands)
  - [Architecture](#architecture)
  - [API and Swagger](#api-and-swagger)
  - [Frontend Routes](#frontend-routes)
  - [Troubleshooting](#troubleshooting)
  - [Roadmap](#roadmap)
  - [Contributing](#contributing)

## Overview

Purple Mango includes:

- Solana program (Anchor/Rust) for listing, buying, canceling, and minting flows.
- Go backend API + indexer for chain event ingestion and query endpoints.
- Next.js frontend for marketplace UX.
- Postgres in Docker for local persistence.

## Tech Stack

- Blockchain: Solana local validator + Anchor
- Program: Rust
- Backend: Go, Gin, GORM
- Frontend: Next.js (App Router), React, Tailwind CSS
- Database: PostgreSQL (Docker Compose)

## Repository Structure

- `backend/` - API server and indexer code.
- `frontend/` - web app.
- `solana_nft_marketplace/` - Anchor workspace and deployment scripts.
- `docker-compose.yml` - local infrastructure.
- `.local-dev/logs/` - runtime logs for local services.

## Screenshots


![Home](docs/screenshots/HomePage.png)
![Explore](docs/screenshots/Explore.png)
![buy](docs/screenshots/Buy.png)
![Portfolio](docs/screenshots/PortfolioBuyer.png)
![Portfolio](docs/screenshots/PortfolioSeller.png)
![NFT Detail](docs/screenshots/AINFTDetails.png)
![Mint](docs/screenshots/Mint.png)
![SubmitNFT](docs/screenshots/SubmitNFT.png)
![AI Mint](docs/screenshots/AIMint.png)
![wallet lucky](docs/screenshots/Walletluck.png)
![Wallet](docs/screenshots/Wallet.png)
![AI Mint Detail](docs/screenshots/AIMint.png)
![Activity](docs/screenshots/Activity.png)
![FAQ](docs/screenshots/FAQ.png)



## Prerequisites

- Rust + Anchor CLI
- Solana CLI
- Go 1.22+
- Node.js 18+
- Docker + Docker Compose
- Phantom (or compatible Solana wallet extension)

## Quick Start

1. Start full local stack:

```bash
./start-local.sh
```

2. Open app:

```text
http://localhost:3000
```

3. Reset chain + DB + sample data (destructive):

```bash
make reset
```

4. Resume services without wipe:

```bash
make resume
```

## Environment Variables

Common keys used locally:

```dotenv
SOLANA_RPC_URL=http://127.0.0.1:8899
SOLANA_WS_URL=ws://127.0.0.1:8900
SOLANA_PROGRAM_ID=Dn1rNLeSKJqJba5rqRmDKhpJLFt3NUuk3ZCx3FYnTWRS
DATABASE_URL=postgres://tea_user:tea_password@localhost:5432/nft_marketplace?sslmode=disable
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_SOLANA_RPC_URL=http://127.0.0.1:8899
METADATA_STORAGE_PROVIDER=local
IPFS_GATEWAY_BASE_URL=https://ipfs.io/ipfs
IPFS_API_URL=
PINATA_JWT=
PINATA_API_URL=https://api.pinata.cloud/pinning/pinFileToIPFS
IMAGE_GENERATION_URL_TEMPLATE=https://image.pollinations.ai/prompt/{prompt}?width=1024&height=1024&model=flux&nologo=true
IMAGE_GENERATION_SECONDARY_PROVIDER=huggingface
IMAGE_GENERATION_SECONDARY_URL_TEMPLATE=https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-2-1
IMAGE_GENERATION_SECONDARY_API_KEY=
IMAGE_GENERATION_SECONDARY_HF_MODEL=black-forest-labs/FLUX.1-schnell
```

Metadata providers:

- `local`: write and serve metadata from backend.
- `ipfs`: upload via IPFS HTTP API.
- `pinata`: upload via Pinata using JWT.
- `auto`: remote provider if configured, otherwise local.

Image generation providers:

- `IMAGE_GENERATION_URL_TEMPLATE`: primary Pollinations prompt template.
- `IMAGE_GENERATION_SECONDARY_PROVIDER=template`: use a generic GET fallback URL template.
- `IMAGE_GENERATION_SECONDARY_PROVIDER=huggingface`: use a Hugging Face model endpoint and optional API key.

## Indexer

The indexer listens to Solana program logs, decodes Anchor events, and writes the resulting listings, sales, cancellations, and checkpoints into Postgres. The API and frontend read from that database, so the indexer is what keeps the marketplace state in sync with the chain.

### What it does

- Subscribes to the Solana program via WebSocket logs.
- Decodes Anchor events such as `NFTListed`, `NFTSold`, `ListingCancelled`, and `NFTMinted`.
- Stores normalized rows in the database tables used by the API.
- Tracks progress with a checkpoint so restarts resume from the last processed slot.
- Uses a poller as a safety net if WebSocket logs are missed.

### How to run it

```bash
cd backend
go run ./cmd/indexer
```

The indexer expects at least these values to be available in the environment:

```dotenv
SOLANA_RPC_URL=http://127.0.0.1:8899
SOLANA_WS_URL=ws://127.0.0.1:8900
SOLANA_PROGRAM_ID=Dn1rNLeSKJqJba5rqRmDKhpJLFt3NUuk3ZCx3FYnTWRS
DATABASE_URL=postgres://tea_user:tea_password@localhost:5432/nft_marketplace?sslmode=disable
```

### Usage notes

- Start the validator, database, and API before relying on the indexer for fresh data.
- If you reset local chain state, the indexer may need to rescan or reconcile stale records.
- If activity looks behind, wait a few seconds for the listener and poller to catch up, then refresh the UI.

## Development Commands

Backend API:

```bash
cd backend
go run ./cmd/api
```

Backend indexer:

```bash
cd backend
go run ./cmd/indexer
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Frontend production build:

```bash
cd frontend
npm run build
npm run start
```

Database only:

```bash
docker compose up -d postgres
```

## Architecture

High-level flow:

1. Wallet signs marketplace transactions on Solana.
2. Program emits events (`NFTListed`, `NFTSold`, `ListingCancelled`, `NFTMinted`).
3. Indexer consumes events from RPC/WS and writes to Postgres.
4. API serves normalized and enriched data for frontend routes.
5. Frontend uses API + wallet connection to render market state and user portfolio.

## API and Swagger

- Swagger UI: `http://localhost:8080/swagger/index.html`
- OpenAPI JSON: `http://localhost:8080/swagger/doc.json`

Example endpoints:

- `GET /listings`
- `GET /listings/:mint`
- `GET /nfts/:mint`
- `GET /sales`
- `GET /events`
- `GET /portfolio/:wallet`
- `GET /stats`

Admin/local recovery endpoints:

- `POST /admin/scan-recovery`
- `POST /admin/sync`

## Frontend Routes

- `/` - homepage
- `/explore` - listing browser
- `/nft/[mint]` - NFT detail
- `/mint` - mint hub
- `/submit` - register and list existing mint
- `/portfolio` - holdings, listings, purchases, sales
- `/activity` - timeline of market events
- `/faq` - user help and support content

## Troubleshooting

- Slow first page load in dev:
    - First route compile can take several seconds with webpack.
    - Subsequent loads should be faster.
- Frontend seems stuck on portfolio interactions:
    - Restart frontend and ensure only one Next dev process is running.
- Stale portfolio/activity data:
    - Wait a few seconds for indexer ingestion and refresh.
- Local validator reset behavior:
    - Local chain state is ephemeral between resets. Use `make resume` to keep current state and `make reset` when you intentionally want a clean slate.

## Roadmap

- Auction support
- Collection analytics and floor tracking
- cNFT support
- Offer/swap flows
- Expanded licensing and membership utility features

## Contributing

- Keep changes focused and scoped.
- Prefer minimal diffs and preserve existing style.
- For local state-sensitive changes, document reset/resume expectations.