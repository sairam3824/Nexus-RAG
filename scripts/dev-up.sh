#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

load_env_file() {
  local env_file="$1"
  [[ -f "$env_file" ]] || return 0

  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" ]] && continue
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" == *=* ]] || continue

    local key="${line%%=*}"
    local value="${line#*=}"

    key="$(printf '%s' "$key" | xargs)"
    if [[ "$value" =~ ^\".*\"$ ]] || [[ "$value" =~ ^\'.*\'$ ]]; then
      value="${value:1:${#value}-2}"
    fi

    export "$key=$value"
  done < "$env_file"
}

load_env_file ".env"

POSTGRES_DB="${POSTGRES_DB:-multimodal_rag}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-postgres}"

LOCAL_DATABASE_URL="${LOCAL_DATABASE_URL:-postgresql+psycopg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}}"
LOCAL_REDIS_URL="${LOCAL_REDIS_URL:-redis://localhost:6379/0}"
LOCAL_STORAGE_PATH_DEFAULT="$ROOT_DIR/backend/data/uploads"
LOCAL_STORAGE_PATH_LOCAL="${LOCAL_STORAGE_PATH_LOCAL:-$LOCAL_STORAGE_PATH_DEFAULT}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
WEB_PORT="${WEB_PORT:-3000}"

find_python() {
  local candidates=(
    "$ROOT_DIR/backend/.venv/bin/python"
    "$ROOT_DIR/.venv/bin/python"
    "/opt/anaconda3/bin/python"
    "$(command -v python3 || true)"
    "$(command -v python || true)"
  )

  for candidate in "${candidates[@]}"; do
    if [[ -n "$candidate" && -x "$candidate" ]]; then
      echo "$candidate"
      return 0
    fi
  done

  return 1
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1"
    exit 1
  fi
}

port_in_use() {
  local port="$1"
  lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
}

require_command npm
require_command lsof

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  DOCKER_AVAILABLE="true"
else
  DOCKER_AVAILABLE="false"
fi

PYTHON_BIN="$(find_python)" || {
  echo "Could not find a usable Python interpreter."
  exit 1
}

export DATABASE_URL="$LOCAL_DATABASE_URL"
export REDIS_URL="$LOCAL_REDIS_URL"
export LOCAL_STORAGE_PATH="$LOCAL_STORAGE_PATH_LOCAL"
export WEB_ORIGIN="${WEB_ORIGIN:-http://localhost:${WEB_PORT}}"
export NEXT_PUBLIC_APP_URL="${NEXT_PUBLIC_APP_URL:-http://localhost:${WEB_PORT}}"
export NEXT_PUBLIC_API_PROXY="${NEXT_PUBLIC_API_PROXY:-/api/proxy}"
export BACKEND_INTERNAL_URL="http://localhost:${BACKEND_PORT}"

mkdir -p "$LOCAL_STORAGE_PATH"

cleanup() {
  local exit_code=$?
  trap - EXIT INT TERM
  if [[ ${#PIDS[@]} -gt 0 ]]; then
    echo
    echo "Stopping local app processes..."
    kill "${PIDS[@]}" >/dev/null 2>&1 || true
    wait "${PIDS[@]}" >/dev/null 2>&1 || true
  fi
  exit "$exit_code"
}

wait_for_any_process() {
  while true; do
    for pid in "${PIDS[@]}"; do
      if ! kill -0 "$pid" >/dev/null 2>&1; then
        wait "$pid" >/dev/null 2>&1 || true
        return 0
      fi
    done
    sleep 1
  done
}

PIDS=()
trap cleanup EXIT INT TERM

if [[ "$DOCKER_AVAILABLE" == "true" ]]; then
  echo "Starting Postgres and Redis via Docker..."
  docker compose up -d postgres redis >/dev/null
else
  echo "Docker daemon is not running."
  echo "Skipping automatic Postgres/Redis startup."
  echo "Make sure Postgres is available on localhost:5432 and Redis on localhost:6379 before continuing."
fi

echo "Running migrations against localhost database..."
(
  cd "$ROOT_DIR/backend"
  "$PYTHON_BIN" -m alembic upgrade head
)

if port_in_use "$BACKEND_PORT"; then
  echo "Port ${BACKEND_PORT} is already in use."
  echo "Run: lsof -nP -iTCP:${BACKEND_PORT} -sTCP:LISTEN"
  echo "Then stop that process, or rerun with BACKEND_PORT=<new-port> WEB_PORT=<new-port> npm run dev"
  exit 1
fi

if port_in_use "$WEB_PORT"; then
  echo "Port ${WEB_PORT} is already in use."
  echo "Run: lsof -nP -iTCP:${WEB_PORT} -sTCP:LISTEN"
  echo "Then stop that process, or rerun with WEB_PORT=<new-port> npm run dev"
  exit 1
fi

echo "Starting backend API on http://localhost:${BACKEND_PORT}"
(
  cd "$ROOT_DIR/backend"
  PYTHONPATH="$ROOT_DIR/backend" exec "$PYTHON_BIN" -m uvicorn app.main:app --reload --host 0.0.0.0 --port "$BACKEND_PORT"
) &
PIDS+=("$!")

echo "Starting background worker"
(
  cd "$ROOT_DIR/backend"
  PYTHONPATH="$ROOT_DIR/backend" exec "$PYTHON_BIN" -m celery -A app.worker.celery_app worker --loglevel=INFO -Q documents,celery
) &
PIDS+=("$!")

echo "Starting frontend on http://localhost:${WEB_PORT}"
(
  cd "$ROOT_DIR/apps/web"
  exec npm run dev -- --hostname 0.0.0.0 --port "$WEB_PORT"
) &
PIDS+=("$!")

echo
echo "Application is starting."
echo "Frontend:  http://localhost:${WEB_PORT}"
echo "Backend:   http://localhost:${BACKEND_PORT}"
echo "Health:    http://localhost:${BACKEND_PORT}/healthz"
echo
echo "Press Ctrl+C to stop the frontend, backend, and worker."
echo "Postgres and Redis containers will remain running."
echo

wait_for_any_process
