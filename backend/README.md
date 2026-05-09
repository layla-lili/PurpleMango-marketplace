# Backend Storage Configuration

The backend stores AI-generated NFT metadata through a provider switch controlled by `METADATA_STORAGE_PROVIDER`.

## Providers

- `pinata`: uploads metadata and any referenced image to Pinata using `PINATA_JWT`.
- `ipfs`: uploads directly to an IPFS HTTP API endpoint using `IPFS_API_URL`.
- `local`: writes metadata to local disk under the backend data directory.
- `auto`: prefers the first configured remote provider, then falls back to local storage.

## Current setup

The default workspace configuration uses Pinata:

```dotenv
METADATA_STORAGE_PROVIDER=pinata
PINATA_JWT=...
PINATA_API_URL=https://api.pinata.cloud/pinning/pinFileToIPFS
```

If Pinata is unavailable, switch to `local` for disk-backed metadata or `ipfs` for a raw IPFS API endpoint.

## Local fallback

When `METADATA_STORAGE_PROVIDER=auto` and no remote provider is configured, the backend writes metadata files locally and serves them back from `/ai/metadata/:id`.
