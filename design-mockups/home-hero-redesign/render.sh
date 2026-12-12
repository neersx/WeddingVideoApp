#!/usr/bin/env bash
# Renders each board to PNG with headless Chrome (fonts load from the web).
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shot() { "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=8000 --allow-file-access-from-files --window-size="$2" --screenshot="$1.png" "file://$PWD/$1.html" 2>/dev/null; }
shot hero-a-template-fan 1800,1260
shot hero-b-try-it 1800,1260
shot hero-c-reel-wall 1800,1260
ls -l *.png
