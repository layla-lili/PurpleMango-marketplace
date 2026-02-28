#!/bin/bash

# NFT Marketplace - Simple Manual Startup
# This is for when you want to run services in your current/separate terminals
# Usage: Just copy-paste each section into different terminal windows

PROJECT_ROOT="/Users/laylaabdulla/nft-marketplace"

echo "🚀 NFT Marketplace Manual Startup"
echo "=================================="
echo ""
echo "Run each command in a SEPARATE terminal window:"
echo ""
echo "Terminal 1 - Docker:"
echo "==================="
echo "cd $PROJECT_ROOT && docker compose up -d"
echo ""
echo "Terminal 2 - Solana Validator:"
echo "=============================="
echo "cd $PROJECT_ROOT && solana-test-validator"
echo ""
echo "Terminal 3 - Backend:"
echo "===================="
echo "cd $PROJECT_ROOT/backend && npm run dev"
echo ""
echo "Terminal 4 - Frontend:"
echo "====================="
echo "cd $PROJECT_ROOT/frontend && npm run dev"
echo ""
echo "=================================="
echo "Then open: http://localhost:3000"
echo "=================================="
