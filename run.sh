#!/usr/bin/env bash
# run.sh — lanzar el juego (Isla 3D WebGPU) y probarlo
set -euo pipefail

cd "$(dirname "$0")"

MODE="${1:-dev}"   # dev | build | preview

# Servidor MCP local (Qwen4 via PolyStrata) para la mujer de la isla.
if ! curl -s -m 1 http://127.0.0.1:8765/ >/dev/null 2>&1; then
  node server/mcp-server.mjs &
  MCP_PID=$!
  trap 'kill "$MCP_PID" 2>/dev/null || true' EXIT
fi

if [ ! -d node_modules ]; then
  echo "[run] Instalando dependencias..."
  npm install
fi

case "$MODE" in
  dev)
    echo "[run] Iniciando servidor de desarrollo (Vite) en http://localhost:5173"
    exec npm run dev -- --host
    ;;
  build)
    echo "[run] Compilando..."
    npm run build
    echo "[run] Build listo en ./dist — sirviendo con preview en http://localhost:4173"
    exec npm run preview -- --host
    ;;
  *)
    echo "Uso: ./run.sh [dev|build]" >&2
    exit 1
    ;;
esac