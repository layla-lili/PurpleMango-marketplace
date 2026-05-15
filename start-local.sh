#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VALIDATOR_DIR="$ROOT_DIR/solana_nft_marketplace"
BACKEND_DIR="$ROOT_DIR/backend/cmd/indexer"
FRONTEND_DIR="$ROOT_DIR/frontend"
LOG_DIR="$ROOT_DIR/.local-dev/logs"
TOKEN_METADATA_PROGRAM_ID="metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s"

mkdir -p "$LOG_DIR"

load_env_file() {
  local file_path="$1"
  if [[ -f "$file_path" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$file_path"
    set +a
  fi
}

load_env_file "$ROOT_DIR/.env"
load_env_file "$ROOT_DIR/backend/.env"

program_id_from_anchor() {
  awk -F' = ' '$1 == "solana_nft_marketplace" { gsub(/"/, "", $2); print $2; exit }' "$VALIDATOR_DIR/Anchor.toml"
}

export SOLANA_RPC_URL="${SOLANA_RPC_URL:-http://127.0.0.1:8899}"
export SOLANA_WS_URL="${SOLANA_WS_URL:-ws://127.0.0.1:8900}"
export SOLANA_PROGRAM_ID="${SOLANA_PROGRAM_ID:-$(program_id_from_anchor)}"
export NEXT_PUBLIC_SOLANA_RPC_URL="${NEXT_PUBLIC_SOLANA_RPC_URL:-$SOLANA_RPC_URL}"
export NEXT_PUBLIC_SOLANA_WS_URL="${NEXT_PUBLIC_SOLANA_WS_URL:-$SOLANA_WS_URL}"
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8080}"

if [[ -z "$SOLANA_PROGRAM_ID" ]]; then
  echo "Could not determine SOLANA_PROGRAM_ID from Anchor.toml" >&2
  exit 1
fi

port_is_listening() {
  local port="$1"
  lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
}

wait_for_validator() {
  for _ in {1..60}; do
    if curl -sS -X POST "$SOLANA_RPC_URL" \
      -H 'Content-Type: application/json' \
      -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' \
      | grep -q '"result":"ok"'; then
      return 0
    fi
    sleep 1
  done

  echo "Validator did not become healthy at $SOLANA_RPC_URL" >&2
  return 1
}

ensure_program_deployed() {
  if solana account "$SOLANA_PROGRAM_ID" --url "$SOLANA_RPC_URL" >/dev/null 2>&1; then
    echo "Marketplace program already deployed: $SOLANA_PROGRAM_ID"
    return 0
  fi

  echo "Marketplace program missing; building and deploying Anchor program..."
  (cd "$VALIDATOR_DIR" && anchor build && anchor deploy)
}

start_background_service() {
  local name="$1"
  local workdir="$2"
  local logfile="$3"
  shift 3

  (
    cd "$workdir"
    exec "$@"
  ) >"$logfile" 2>&1 &

  echo $! >"$LOG_DIR/$name.pid"
  echo "$name started with pid $(cat "$LOG_DIR/$name.pid")"
}

if ! port_is_listening 8899; then
  echo "Starting local validator..."
  start_background_service \
    "validator" \
    "$VALIDATOR_DIR" \
    "$LOG_DIR/validator.log" \
    solana-test-validator \
      --url https://api.devnet.solana.com \
      --clone-upgradeable-program "$TOKEN_METADATA_PROGRAM_ID"
else
  echo "Validator already listening on port 8899; reusing it."
fi

wait_for_validator
ensure_program_deployed

if ! port_is_listening 8080; then
  echo "Starting backend indexer/API..."
  start_background_service \
    "backend" \
    "$BACKEND_DIR" \
    "$LOG_DIR/backend.log" \
    go run .
else
  echo "Backend already listening on port 8080; reusing it."
fi

if ! port_is_listening 3000; then
  echo "Starting frontend..."
  start_background_service \
    "frontend" \
    "$FRONTEND_DIR" \
    "$LOG_DIR/frontend.log" \
    npm run dev
else
  echo "Frontend already listening on port 3000; reusing it."
fi

echo "Local stack is up. Logs live in $LOG_DIR"
echo "Validator: $SOLANA_RPC_URL"
echo "Backend:   http://localhost:8080"
echo "Frontend:  http://localhost:3000"
