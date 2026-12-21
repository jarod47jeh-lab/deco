#!/usr/bin/env bash
# Démarre l'atelier : crée l'environnement Python au premier lancement, puis le serveur.
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -x .venv/bin/uvicorn ]; then
  python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi
echo "Atelier : http://localhost:${PORT:-8000}"
exec .venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port "${PORT:-8000}"
