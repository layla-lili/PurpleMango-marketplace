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

Add screenshots under `docs/screenshots/` and keep names stable so links remain valid.

- Home: `docs/screenshots/home.png`
- Explore: `docs/screenshots/explore.png`
- NFT Detail: `docs/screenshots/nft-detail.png`
- Portfolio: `docs/screenshots/portfolio.png`
- FAQ: `docs/screenshots/faq.png`

Example markdown snippet:

```md
![Home](docs/screenshots/HomePage.png)
![Explore](docs/screenshots/ExplorePage.png)
![Portfolio](docs/screenshots/PortfolioBuyer.png)
![Portfolio](docs/screenshots/PortfolioSeller.png)
![NFT Detail](docs/screenshots/NFTDetailPage.png)
![FAQ](docs/screenshots/FAQ.png)
![Mint](docs/screenshots/Mint.png)
![SubmitNFT](docs/screenshots/SubmitNFT.png)
![Activity](docs/screenshots/Activity.png)
![AI Mint](docs/screenshots/AIMint.png)
![AI Mint Detail](docs/screenshots/AIMintDetail.png)
![Wallet](docs/screenshots/Wallet.png)
```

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
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_SOLANA_RPC_URL=http://127.0.0.1:8899
METADATA_STORAGE_PROVIDER=local
IPFS_API_URL=
PINATA_JWT=
IMAGE_GENERATION_URL_TEMPLATE=https://image.pollinations.ai/prompt/{prompt}?width=1024&height=1024&model=flux&nologo=true
```

Metadata providers:

- `local`: write and serve metadata from backend.
- `ipfs`: upload via IPFS HTTP API.
- `pinata`: upload via Pinata using JWT.
- `auto`: remote provider if configured, otherwise local.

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