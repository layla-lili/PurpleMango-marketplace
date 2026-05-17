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

## AI Image Generation Providers

The backend uses Pollinations as the primary provider and supports an optional secondary fallback.

### Primary (default)

```dotenv
IMAGE_GENERATION_URL_TEMPLATE=https://image.pollinations.ai/prompt/{prompt}?width=1024&height=1024&model=flux&nologo=true
```

### Optional secondary (generic URL template)

```dotenv
IMAGE_GENERATION_SECONDARY_PROVIDER=template
IMAGE_GENERATION_SECONDARY_URL_TEMPLATE=https://example.com/generate?prompt={prompt}&width=1024&height=1024
```

### Optional secondary (Hugging Face)

```dotenv
IMAGE_GENERATION_SECONDARY_PROVIDER=huggingface
IMAGE_GENERATION_SECONDARY_URL_TEMPLATE=https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-2-1
IMAGE_GENERATION_SECONDARY_API_KEY=hf_xxx
```

Notes:
- `IMAGE_GENERATION_SECONDARY_URL_TEMPLATE` is optional for Hugging Face mode. If omitted, the backend uses `IMAGE_GENERATION_SECONDARY_HF_MODEL` or defaults to `stabilityai/stable-diffusion-2-1`.
- The `/ai/generate-image` response may include `warning` and `retry_after_seconds` when providers are rate-limited and fallback artwork is returned.
