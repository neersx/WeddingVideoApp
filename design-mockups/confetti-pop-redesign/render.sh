#!/usr/bin/env bash
# Renders each board to PNG with headless Chrome (fonts load from the web).
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shot() { "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1.25 --virtual-time-budget=8000 --allow-file-access-from-files --window-size="$2" --screenshot="$1.png" "file://$PWD/$1.html" 2>/dev/null; }
for b in concept-a-balloon-pop concept-b-big-number concept-c-surprise-box; do shot "$b" 1660,1830; done
shot board-d-backdrops 1420,1960
ls -l *.png
