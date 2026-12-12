#!/usr/bin/env bash
# Renders each concept board to PNG with headless Chrome (fonts load from the web).
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shot() { "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1.5 --virtual-time-budget=8000 --allow-file-access-from-files --window-size=1670,1000 --screenshot="$1.png" "file://$PWD/$1.html" 2>/dev/null; }
for b in concept-a-genda-toran concept-b-haldi-sunburst concept-c-sangeet-night; do shot "$b"; done
ls -l *.png
