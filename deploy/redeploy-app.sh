#!/usr/bin/env bash
set -Eeuo pipefail

# chmod +x /var/www/invitawedds/WeddingVideoApp/deploy/redeploy-app.sh
# sudo bash /var/www/invitawedds/WeddingVideoApp/deploy/redeploy-app.sh
# Safe redeploy for an already-configured InvitaWedds VPS.
# This script keeps the existing nginx and SSL certificate setup untouched.
# sudo nano /etc/invitawedds/backend.env  Environment Variable
APP_USER="${APP_USER:-invitawedds}"
APP_DIR="${APP_DIR:-/var/www/invitawedds/WeddingVideoApp}"
BRANCH="${BRANCH:-main}"
FRONTEND_BACKEND_URL="${FRONTEND_BACKEND_URL:-https://invitavideos.com}"
WEB_ROOT="${WEB_ROOT:-/var/www/invitawedds/web/build}"
ENV_FILE="${ENV_FILE:-/etc/invitawedds/backend.env}"
BACKEND_SERVICE="${BACKEND_SERVICE:-instawedds-backend.service}"
RENDER_SERVICE="${RENDER_SERVICE:-instawedds-render.service}"
PULL_LATEST="${PULL_LATEST:-true}"
INSTALL_DEPS="${INSTALL_DEPS:-true}"
RESTART_SERVICES="${RESTART_SERVICES:-true}"
NPM_CACHE_DIR="${NPM_CACHE_DIR:-/var/lib/${APP_USER}/.npm}"
# GOOGLE_CLIENT_ID is the BACKEND's audience allowlist and may be a
# comma-separated list (e.g. "old,new" while migrating web clients — see
# _verify_google_credential in backend/server.py). The frontend's Google
# Identity Services `client_id` must be a single id, never a list — passing
# the raw comma-separated value here bakes an invalid client_id into the
# built bundle and breaks web login in production with "Error 401:
# invalid_client" (mobile keeps working because it authenticates via its own
# EXPO_PUBLIC_GOOGLE_CLIENT_ID, a separate pipeline). Set
# FRONTEND_GOOGLE_CLIENT_ID explicitly during a multi-id migration; otherwise
# it defaults to the first id in GOOGLE_CLIENT_ID.
GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-}"
FRONTEND_GOOGLE_CLIENT_ID="${FRONTEND_GOOGLE_CLIENT_ID:-}"
MOBILE_GOOGLE_CLIENT_IDS="${MOBILE_GOOGLE_CLIENT_IDS:-}"
ADMIN_EMAILS="${ADMIN_EMAILS:-}"
RECAPTCHA_SITE_KEY="${RECAPTCHA_SITE_KEY:-}"
RECAPTCHA_SECRET_KEY="${RECAPTCHA_SECRET_KEY:-}"
RECAPTCHA_SCORE_THRESHOLD="${RECAPTCHA_SCORE_THRESHOLD:-}"
RECAPTCHA_EXPECTED_ACTION="${RECAPTCHA_EXPECTED_ACTION:-}"
STORAGE_BACKEND="${STORAGE_BACKEND:-}"
MONGO_URL="${MONGO_URL:-}"
DB_NAME="${DB_NAME:-}"
CORS_ORIGINS="${CORS_ORIGINS:-}"
RENDER_SERVICE_URL="${RENDER_SERVICE_URL:-}"
INTERNAL_BASE_URL="${INTERNAL_BASE_URL:-}"
# Billing (RazorPay). Only these RAZORPAY_* keys and BILLING_USD_ENABLED are
# read by the backend. USD checkout is on by default: if the env file has no
# BILLING_USD_ENABLED line, this script adds `true`. For INR-only, pass
# BILLING_USD_ENABLED=false once (it is saved and respected afterwards).
# USD orders also need international payments enabled on the RazorPay account.
RAZORPAY_KEY_ID="${RAZORPAY_KEY_ID:-}"
RAZORPAY_KEY_SECRET="${RAZORPAY_KEY_SECRET:-}"
RAZORPAY_WEBHOOK_SECRET="${RAZORPAY_WEBHOOK_SECRET:-}"
BILLING_ENABLED="${BILLING_ENABLED:-}"
BILLING_USD_ENABLED="${BILLING_USD_ENABLED:-}"
# AI videos (Claude) and saved-video storage (Cloudinary). Both are optional:
# without ANTHROPIC_API_KEY, AI videos are planned by built-in rules; without
# Cloudinary, "Save video" is unavailable. Values are saved to the env file.
ANTHROPIC_API_KEY="${ANTHROPIC_API_KEY:-}"
# New Year AI video: stays off unless the Runway API key is set.
RUNWAYML_API_SECRET="${RUNWAYML_API_SECRET:-}"
NEW_YEAR_MONTHLY_BUDGET_USD="${NEW_YEAR_MONTHLY_BUDGET_USD:-}"
CLOUDINARY_URL="${CLOUDINARY_URL:-}"
CLOUDINARY_CLOUD_NAME="${CLOUDINARY_CLOUD_NAME:-}"
CLOUDINARY_API_KEY="${CLOUDINARY_API_KEY:-}"
CLOUDINARY_API_SECRET="${CLOUDINARY_API_SECRET:-}"
CLOUDINARY_FOLDER="${CLOUDINARY_FOLDER:-}"
# Auth: first-party session tokens + Sign in with Apple. SESSION_SECRET must be a
# strong random string in production (used to sign session JWTs). APPLE_BUNDLE_IDS
# is the comma-separated list of bundle ids accepted as the Apple token audience.
SESSION_SECRET="${SESSION_SECRET:-}"
SESSION_TTL_DAYS="${SESSION_TTL_DAYS:-}"
APPLE_BUNDLE_IDS="${APPLE_BUNDLE_IDS:-}"

log() { printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

read_env_value() {
  local key="$1"
  [[ -f "$ENV_FILE" ]] || return 0
  sed -n "s|^${key}=||p" "$ENV_FILE" | tail -n 1
}

upsert_env_value() {
  local key="$1"
  local value="$2"
  local tmp
  [[ -n "$value" ]] || return 0
  [[ -f "$ENV_FILE" ]] || return 0

  tmp="$(mktemp)"
  awk -v key="$key" -v value="$value" '
    BEGIN { updated = 0 }
    $0 ~ "^" key "=" {
      print key "=" value
      updated = 1
      next
    }
    { print }
    END {
      if (!updated) print key "=" value
    }
  ' "$ENV_FILE" > "$tmp"
  cat "$tmp" > "$ENV_FILE"
  rm -f "$tmp"
}

[[ "$(id -u)" -eq 0 ]] || fail "Run this script as root: sudo bash deploy/redeploy-app.sh"
[[ -d "$APP_DIR" ]] || fail "APP_DIR does not exist: $APP_DIR"
[[ -d "$APP_DIR/frontend" ]] || fail "Frontend directory not found: $APP_DIR/frontend"

if ! id "$APP_USER" >/dev/null 2>&1; then
  fail "Application user does not exist: $APP_USER"
fi

if [[ -z "$GOOGLE_CLIENT_ID" ]]; then
  GOOGLE_CLIENT_ID="$(read_env_value GOOGLE_CLIENT_ID)"
fi
if [[ -z "$FRONTEND_GOOGLE_CLIENT_ID" ]]; then
  # First id only — GOOGLE_CLIENT_ID may be a comma-separated audience list;
  # the frontend build needs exactly one.
  FRONTEND_GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID%%,*}"
fi
if [[ -z "$ADMIN_EMAILS" ]]; then
  ADMIN_EMAILS="$(read_env_value ADMIN_EMAILS)"
fi
if [[ -z "$RECAPTCHA_SITE_KEY" ]]; then
  RECAPTCHA_SITE_KEY="$(read_env_value RECAPTCHA_SITE_KEY)"
fi

log "Repairing frontend file ownership"
mkdir -p "$NPM_CACHE_DIR"
chown -R "$APP_USER:$APP_USER" "$APP_DIR/frontend" "$NPM_CACHE_DIR"

if [[ "$PULL_LATEST" == "true" && -d "$APP_DIR/.git" ]]; then
  log "Pulling latest source from $BRANCH"
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" checkout "$BRANCH"
  git -C "$APP_DIR" pull --ff-only origin "$BRANCH"
fi

if [[ "$INSTALL_DEPS" == "true" ]]; then
  # Backend Python deps: required whenever requirements.txt changes (e.g. the
  # razorpay package for billing). The backend runs from this venv, so a missing
  # dependency crash-loops the service on restart. Self-heals a missing venv.
  log "Installing backend Python dependencies"
  runuser -u "$APP_USER" -- bash -lc "cd '$APP_DIR/backend' && { [ -d .venv ] || python3 -m venv .venv; } && .venv/bin/pip install --upgrade pip >/dev/null && .venv/bin/pip install -r requirements.txt"

  # Country-by-IP database (backend/geoip.py). Optional: sign-in works without it.
  if [[ ! -s "$APP_DIR/backend/geoip/country.mmdb" ]]; then
    log "Downloading GeoIP country database"
    # The folder is tracked in git, so a root `git pull` creates it root-owned;
    # the download runs as $APP_USER and must be able to write there.
    install -d -o "$APP_USER" -g "$APP_USER" "$APP_DIR/backend/geoip"
    runuser -u "$APP_USER" -- bash "$APP_DIR/deploy/update-geoip.sh" "$APP_DIR" || log "GeoIP download failed; continuing without it"
  fi

  log "Installing frontend dependencies"
  runuser -u "$APP_USER" -- bash -lc "cd '$APP_DIR/frontend' && npm_config_cache='$NPM_CACHE_DIR' npm install --legacy-peer-deps"
fi

log "Building frontend"
runuser -u "$APP_USER" -- bash -lc "cd '$APP_DIR/frontend' && npm_config_cache='$NPM_CACHE_DIR' REACT_APP_BACKEND_URL='$FRONTEND_BACKEND_URL' REACT_APP_GOOGLE_CLIENT_ID='$FRONTEND_GOOGLE_CLIENT_ID' REACT_APP_ADMIN_EMAILS='$ADMIN_EMAILS' REACT_APP_RECAPTCHA_SITE_KEY='$RECAPTCHA_SITE_KEY' npm run build"

log "Publishing frontend build to $WEB_ROOT"
rm -rf "$WEB_ROOT"
mkdir -p "$WEB_ROOT"
cp -a "$APP_DIR/frontend/build/." "$WEB_ROOT/"
chown -R "$APP_USER:$APP_USER" "$WEB_ROOT"

if [[ -f "$ENV_FILE" ]]; then
  log "Updating backend environment values supplied for this redeploy"
  upsert_env_value GOOGLE_CLIENT_ID "$GOOGLE_CLIENT_ID"
  upsert_env_value MOBILE_GOOGLE_CLIENT_IDS "$MOBILE_GOOGLE_CLIENT_IDS"
  upsert_env_value ADMIN_EMAILS "$ADMIN_EMAILS"
  upsert_env_value RECAPTCHA_SITE_KEY "$RECAPTCHA_SITE_KEY"
  upsert_env_value RECAPTCHA_SECRET_KEY "$RECAPTCHA_SECRET_KEY"
  upsert_env_value RECAPTCHA_SCORE_THRESHOLD "$RECAPTCHA_SCORE_THRESHOLD"
  upsert_env_value RECAPTCHA_EXPECTED_ACTION "$RECAPTCHA_EXPECTED_ACTION"
  upsert_env_value STORAGE_BACKEND "$STORAGE_BACKEND"
  upsert_env_value MONGO_URL "$MONGO_URL"
  upsert_env_value DB_NAME "$DB_NAME"
  upsert_env_value CORS_ORIGINS "$CORS_ORIGINS"
  upsert_env_value RENDER_SERVICE_URL "$RENDER_SERVICE_URL"
  upsert_env_value INTERNAL_BASE_URL "$INTERNAL_BASE_URL"
  upsert_env_value RAZORPAY_KEY_ID "$RAZORPAY_KEY_ID"
  upsert_env_value RAZORPAY_KEY_SECRET "$RAZORPAY_KEY_SECRET"
  upsert_env_value RAZORPAY_WEBHOOK_SECRET "$RAZORPAY_WEBHOOK_SECRET"
  upsert_env_value BILLING_ENABLED "$BILLING_ENABLED"
  upsert_env_value BILLING_USD_ENABLED "$BILLING_USD_ENABLED"
  if [[ -z "$(read_env_value BILLING_USD_ENABLED)" ]]; then
    upsert_env_value BILLING_USD_ENABLED true
  fi
  upsert_env_value ANTHROPIC_API_KEY "$ANTHROPIC_API_KEY"
  upsert_env_value RUNWAYML_API_SECRET "$RUNWAYML_API_SECRET"
  upsert_env_value NEW_YEAR_MONTHLY_BUDGET_USD "$NEW_YEAR_MONTHLY_BUDGET_USD"
  upsert_env_value CLOUDINARY_URL "$CLOUDINARY_URL"
  upsert_env_value CLOUDINARY_CLOUD_NAME "$CLOUDINARY_CLOUD_NAME"
  upsert_env_value CLOUDINARY_API_KEY "$CLOUDINARY_API_KEY"
  upsert_env_value CLOUDINARY_API_SECRET "$CLOUDINARY_API_SECRET"
  upsert_env_value CLOUDINARY_FOLDER "$CLOUDINARY_FOLDER"
  upsert_env_value SESSION_SECRET "$SESSION_SECRET"
  upsert_env_value SESSION_TTL_DAYS "$SESSION_TTL_DAYS"
  upsert_env_value APPLE_BUNDLE_IDS "$APPLE_BUNDLE_IDS"
fi

if [[ "$RESTART_SERVICES" == "true" ]]; then
  log "Restarting application services"
  systemctl restart "$BACKEND_SERVICE" "$RENDER_SERVICE"
fi

log "Redeploy complete"
printf 'Web root:      %s\n' "$WEB_ROOT"
printf 'Backend URL:   %s\n' "$FRONTEND_BACKEND_URL"
printf 'Services:      %s %s\n' "$BACKEND_SERVICE" "$RENDER_SERVICE"
printf 'Google login:  %s\n' "$([[ -n "$GOOGLE_CLIENT_ID" ]] && printf configured || printf not-configured)"
printf 'reCAPTCHA:     %s\n' "$([[ -n "$RECAPTCHA_SITE_KEY" ]] && printf configured || printf not-configured)"
printf 'RazorPay:      %s\n' "$([[ -n "$(read_env_value RAZORPAY_KEY_ID)" ]] && printf configured || printf not-configured)"
printf 'Claude (AI):   %s\n' "$([[ -n "$(read_env_value ANTHROPIC_API_KEY)" ]] && printf configured || printf 'not configured (AI videos use built-in rules)')"
printf 'Cloudinary:    %s\n' "$([[ -n "$(read_env_value CLOUDINARY_URL)" || -n "$(read_env_value CLOUDINARY_API_SECRET)" ]] && printf configured || printf 'not configured (saving videos unavailable)')"
printf 'USD billing:   %s\n' "$([[ "$(read_env_value BILLING_USD_ENABLED | tr -d "\"'" | tr '[:upper:]' '[:lower:]')" =~ ^(1|true|yes|on)$ ]] && printf enabled || printf 'disabled (INR only)')"
