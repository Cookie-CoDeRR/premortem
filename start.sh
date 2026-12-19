#!/usr/bin/env bash
# One command: serve the app on port 3000 (Codespaces forwards it automatically).
cd "$(dirname "$0")"
exec python3 -m http.server 3000 --directory app --bind 0.0.0.0
