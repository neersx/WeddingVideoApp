#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
shot() { "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=8000 --allow-file-access-from-files --window-size="$2" --screenshot="$1.png" "file://$PWD/$1.html" 2>/dev/null; }
shot hero-a-packs 1800,1180
shot hero-b-calculator 1800,1180
shot hero-c-free-first 1800,1260
ls -l *.png
