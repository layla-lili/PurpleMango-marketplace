#!/bin/bash

# NFT Marketplace - All Services Startup Script
# This script starts all 4 services needed for the marketplace

set -e  # Exit on error

PROJECT_ROOT="/Users/laylaabdulla/nft-marketplace"
cd "$PROJECT_ROOT"

echo "🚀 NFT Marketplace - Starting All Services"
echo "============================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Step 1: Docker
echo -e "${BLUE}[1/4] Starting Docker (PostgreSQL)...${NC}"
docker compose up -d > /dev/null 2>&1
sleep 2

if docker ps | grep -q nft-marketplace-db; then
    echo -e "${GREEN}✅ Docker PostgreSQL started (port 5432)${NC}"
else
    echo -e "${RED}❌ Docker failed to start${NC}"
    exit 1
fi
echo ""

# Step 2: Solana Test Validator
echo -e "${BLUE}[2/4] Starting Solana Test Validator...${NC}"

# Create a new terminal window and run validator (macOS specific)
osascript <<EOF &
tell application "Terminal"
    activate
    do script "cd '$PROJECT_ROOT' && solana-test-validator"
end tell
EOF

sleep 3
echo -e "${GREEN}✅ Solana Test Validator started (check new Terminal window)${NC}"
echo ""

# Step 3: Backend
echo -e "${BLUE}[3/4] Starting Backend Server...${NC}"

osascript <<EOF &
tell application "Terminal"
    activate
    do script "cd '$PROJECT_ROOT/backend' && npm run dev"
end tell
EOF

sleep 3
echo -e "${GREEN}✅ Backend started on port 8080 (check new Terminal window)${NC}"
echo ""

# Step 4: Frontend
echo -e "${BLUE}[4/4] Starting Frontend...${NC}"

osascript <<EOF &
tell application "Terminal"
    activate
    do script "cd '$PROJECT_ROOT/frontend' && npm run dev"
end tell
EOF

sleep 3
echo -e "${GREEN}✅ Frontend started on port 3000 (check new Terminal window)${NC}"
echo ""

echo "============================================"
echo -e "${GREEN}🎉 All services started!${NC}"
echo ""
echo "Access your marketplace:"
echo -e "${BLUE}  🌐 Frontend:  http://localhost:3000${NC}"
echo -e "${BLUE}  📡 Backend:   http://localhost:8080${NC}"
echo -e "${BLUE}  ⛓️  Validator: localhost:8899${NC}"
echo -e "${BLUE}  💾 Database:  localhost:5432${NC}"
echo ""
echo "Next steps:"
echo "  1. Open http://localhost:3000 in your browser"
echo "  2. Connect your Phantom wallet"
echo "  3. Go to Mint page and create an NFT"
echo "  4. Check Explore page to see it"
echo "  5. List it for sale and buy from another wallet"
echo ""
echo "To stop all services:"
echo "  - Close the Terminal windows (Ctrl+C in each)"
echo "  - Run: docker compose down"
echo ""
