#!/usr/bin/env bash
# Downloads the free DB-IP "Country Lite" database used for the server-side IP
# country lookup (backend/geoip.py). Keyless; refreshed monthly by DB-IP, so run
# this from cron (e.g. the 5th of each month) or after a redeploy.
#
# DB-IP Lite is CC BY 4.0: keep the attribution link in the site footer or About page.
#   Usage: deploy/update-geoip.sh [APP_DIR]
set -euo pipefail

APP_DIR="${1:-${APP_DIR:-/var/www/invitawedds/WeddingVideoApp}}"
DEST="${GEOIP_DB_PATH:-$APP_DIR/backend/geoip/country.mmdb}"
mkdir -p "$(dirname "$DEST")"
TMP="$(mktemp "${DEST}.XXXXXX")"
trap 'rm -f "$TMP"' EXIT

for offset in 0 1; do  # this month, else last month (a new file can lag a few days)
  month="$(date -d "-$offset month" +%Y-%m 2>/dev/null || date -v-"${offset}"m +%Y-%m)"
  url="https://download.db-ip.com/free/dbip-country-lite-$month.mmdb.gz"
  if curl -fsSL --max-time 180 "$url" | gunzip > "$TMP" && [ -s "$TMP" ]; then
    chmod 644 "$TMP"
    mv "$TMP" "$DEST"   # atomic; the backend reopens the file when it changes
    echo "GeoIP database updated from $url -> $DEST"
    exit 0
  fi
done
echo "Could not download the GeoIP database" >&2
exit 1
