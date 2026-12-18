#!/usr/bin/env bash
# Renders the concept boards to PNG in parallel with headless Chrome (fonts load from Google Fonts).
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
pids=()
for f in concept-*.html; do
  "$C" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$(mktemp -d)" --force-device-scale-factor=1.5 --virtual-time-budget=8000 --window-size=1654,960 --screenshot="$PWD/${f%.html}.png" "file://$PWD/$f" 2>/dev/null &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
ls -l concept-*.png
