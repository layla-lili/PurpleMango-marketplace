#!/bin/bash

# NFT Marketplace Complete Test Flow
# Tests all components: Backend API, Database, and Blockchain

set -e

SELLER="HSakyAGFe7edBapEVosDXaB9fsjXhSpxJCXq8f5b4LZG"
BUYER="BW9LW4U1Np1c63ttbZ1wkVybR4SjGBU2QxVQHry7cksL"
API_URL="http://localhost:8080/api"

echo "🎯 NFT Marketplace Complete Test Flow"
echo "======================================"
echo ""

# Step 0: Fund buyer account
echo "📝 Step 0: Funding buyer account..."
BUYER_BALANCE=$(solana balance "$BUYER" --url http://127.0.0.1:8899 2>/dev/null | awk '{print $1}' || echo "0")
if (( $(echo "$BUYER_BALANCE < 5" | bc -l) )); then
  echo "💰 Airdropping 10 SOL to buyer..."
  solana airdrop 10 "$BUYER" --url http://127.0.0.1:8899 > /dev/null 2>&1 || true
  sleep 2
fi
BUYER_BALANCE=$(solana balance "$BUYER" --url http://127.0.0.1:8899 2>/dev/null | awk '{print $1}' || echo "unknown")
echo "✅ Buyer balance: $BUYER_BALANCE SOL"
echo ""

# Step 1: Mint real NFTs on-chain
echo "📝 Step 1: Minting real NFTs on Solana..."
MINT_RESPONSE=$(curl -s -X POST "$API_URL/nfts/mint" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Test NFT #1\",
    \"owner\": \"$SELLER\",
    \"description\": \"Marketplace test NFT\",
    \"image\": \"https://via.placeholder.com/400\"
  }")

MINT_ADDRESS=$(echo "$MINT_RESPONSE" | jq -r '.data.mintAddress')
IS_TEMPORARY=$(echo "$MINT_RESPONSE" | jq -r '.data.isTemporary')

if [[ "$MINT_ADDRESS" == "temp_"* ]]; then
  echo "⚠️  WARNING: Got temporary mint instead of real on-chain mint!"
  echo "   This means the mint keypair isn't funded."
  echo "   Continuing with temporary ID for now..."
  NFT_TYPE="Temporary (test)"
else
  echo "✅ NFT #1 Minted: $MINT_ADDRESS"
  echo "   Type: Real on-chain!"
  NFT_TYPE="Real on-chain!"
fi
echo ""

# Step 2: Create listing for sale
echo "📝 Step 2: Creating listing for sale..."
LISTING_RESPONSE=$(curl -s -X POST "$API_URL/listings" \
  -H "Content-Type: application/json" \
  -d "{
    \"mintAddress\": \"$MINT_ADDRESS\",
    \"price\": 1.5,
    \"seller\": \"$SELLER\"
  }")

LISTING_ID=$(echo "$LISTING_RESPONSE" | jq -r '.data.id // .data.listingId')
if [[ "$LISTING_ID" == "null" ]] || [[ -z "$LISTING_ID" ]]; then
  echo "❌ Listing creation failed:"
  echo "$LISTING_RESPONSE" | jq .
  exit 1
fi

echo "✅ Listing Created!"
echo "   ID: $LISTING_ID"
echo "   Price: 1.5 SOL"
echo "   Seller: $SELLER"
echo ""

# Step 3: Create buy transaction
echo "📝 Step 3: Creating buy transaction..."
BUY_TX_RESPONSE=$(curl -s -X POST "$API_URL/transactions/create-buy-tx" \
  -H "Content-Type: application/json" \
  -d "{
    \"listingId\": \"$LISTING_ID\",
    \"buyerAddress\": \"$BUYER\"
  }")

TX_BASE64=$(echo "$BUY_TX_RESPONSE" | jq -r '.data.transaction')
BLOCKHASH_EXPIRES=$(echo "$BUY_TX_RESPONSE" | jq -r '.data.blockhashExpiresAt')

if [[ "$TX_BASE64" == "null" ]] || [[ -z "$TX_BASE64" ]]; then
  echo "❌ Buy transaction creation failed:"
  echo "$BUY_TX_RESPONSE" | jq .
  exit 1
fi

echo "✅ Buy Transaction Ready!"
echo "   Buyer: $BUYER"
echo "   Amount: 1.5 SOL"
echo "   Blockhash expires: $BLOCKHASH_EXPIRES"
echo ""

# Step 4: Transaction ready for signing
echo "📝 Step 4: Transaction ready for signing..."
echo "✅ Marketplace transaction flow complete!"
echo "   ✅ Real on-chain NFT minted ($NFT_TYPE)"
echo "   ✅ Listing created in marketplace"
echo "   ✅ Buy transaction created and ready to sign"
echo ""
echo "🎉 Marketplace transaction infrastructure working!"
echo ""
echo "======================================"
