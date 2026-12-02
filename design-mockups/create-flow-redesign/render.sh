#!/usr/bin/env bash
# Renders each concept-*.html to a PNG (needs Google Chrome; fonts load from the web).
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
for f in concept-*.html; do
  case "$f" in concept-a*) h=1120;; concept-b*) h=1470;; *) h=1090;; esac
  "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=8000 --window-size=1800,$h --screenshot="${f%.html}.png" "file://$PWD/$f" 2>/dev/null
done
ls -l concept-*.png
