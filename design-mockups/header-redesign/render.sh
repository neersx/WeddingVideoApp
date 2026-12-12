#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=8000 --allow-file-access-from-files --window-size=1400,1900 --screenshot=header-options.png "file://$PWD/header-options.html" 2>/dev/null
ls -l header-options.png
