#!/usr/bin/env bash
# Renders each concept board to PNG with headless Chrome (fonts load from Google Fonts).
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
for f in concept-*.html; do
  "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1.5 --virtual-time-budget=8000 --window-size=1654,960 --screenshot="$PWD/${f%.html}.png" "file://$PWD/$f" 2>/dev/null
done
ls -l concept-*.png
