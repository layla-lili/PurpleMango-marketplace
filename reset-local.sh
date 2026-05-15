#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VALIDATOR_DIR="$ROOT_DIR/solana_nft_marketplace"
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

kill_listening_port() {
  local port="$1"
  local pids

  pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  if [[ -n "$pids" ]]; then
    echo "$pids" | xargs kill -TERM >/dev/null 2>&1 || true
    echo "$pids" | xargs kill -KILL >/dev/null 2>&1 || true
  fi
}

kill_by_pattern() {
  local pattern="$1"
  pkill -f "$pattern" >/dev/null 2>&1 || true
}

kill_pid_file() {
  local name="$1"
  local pid_file="$LOG_DIR/$name.pid"

  if [[ -f "$pid_file" ]]; then
    local pid
    pid="$(cat "$pid_file")"
    if [[ -n "$pid" ]]; then
      kill "$pid" >/dev/null 2>&1 || true
      kill -KILL "$pid" >/dev/null 2>&1 || true
    fi
  fi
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

echo "Stopping local services..."
kill_pid_file validator
kill_pid_file backend
kill_pid_file frontend
kill_listening_port 3000
kill_listening_port 8080
kill_listening_port 8899
kill_by_pattern 'solana-test-validator'
kill_by_pattern 'backend/cmd/indexer'
kill_by_pattern 'go run \.'
kill_by_pattern 'next dev'
kill_by_pattern 'npm run dev'

echo "Removing local validator state..."
rm -rf "$VALIDATOR_DIR/test-ledger"
rm -rf "$ROOT_DIR/.anchor/test-ledger"

echo "Starting a fresh local validator..."
(
  cd "$VALIDATOR_DIR"
  exec solana-test-validator \
    --reset \
    --url https://api.devnet.solana.com \
    --clone-upgradeable-program "$TOKEN_METADATA_PROGRAM_ID"
) >"$LOG_DIR/validator.log" 2>&1 &
echo $! >"$LOG_DIR/validator.pid"

wait_for_validator

echo "Deploying Anchor program..."
(cd "$VALIDATOR_DIR" && anchor build && anchor deploy)

if [[ -n "${DATABASE_URL:-}" ]] && command -v psql >/dev/null 2>&1; then
  echo "Resetting local Postgres tables..."
  psql "$DATABASE_URL" -c \
    "BEGIN; TRUNCATE nft_listings, nft_sales, event_logs, checkpoint_data RESTART IDENTITY CASCADE; COMMIT;"
fi

echo "Launching the normal local stack..."
"$ROOT_DIR/start-local.sh"
