#!/usr/bin/env bash
set -Eeuo pipefail

# DreamWedds Wedding Video App deployment for Ubuntu 22.04/24.04.
# Run as root on the VPS. Override the variables below through the environment.

APP_NAME="${APP_NAME:-invitawedds}"
SERVICE_NAME="${SERVICE_NAME:-instawedds}"
APP_USER="${APP_USER:-invitawedds}"
APP_DIR="${APP_DIR:-/var/www/invitawedds/WeddingVideoApp}"
DOMAIN="${DOMAIN:-invitavideos.com}"
LEGACY_DOMAIN="${LEGACY_DOMAIN:-invitawedds.com}"
SOURCE_DIR="${SOURCE_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
REPO_URL="${REPO_URL:-}"
BRANCH="${BRANCH:-main}"
STORAGE_BACKEND="${STORAGE_BACKEND:-memory}"
MONGO_URL="${MONGO_URL:-mongodb://127.0.0.1:27017}"
DB_NAME="${DB_NAME:-invitavideodb}"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"
ENABLE_TLS="${ENABLE_TLS:-true}"
CERTBOT_DOMAINS="${CERTBOT_DOMAINS:-$DOMAIN}"
FRONTEND_BACKEND_URL="${FRONTEND_BACKEND_URL:-}"
CORS_ORIGINS="${CORS_ORIGINS:-}"
# GOOGLE_CLIENT_ID is the BACKEND's audience allowlist and may be a
# comma-separated list (see backend/server.py's _verify_google_credential).
# The frontend's Google Identity Services client_id must be a single id, so
# FRONTEND_GOOGLE_CLIENT_ID defaults to just the first one — passing the raw
# list bakes an invalid client_id into the bundle and breaks web login with
# "Error 401: invalid_client" (see deploy/redeploy-app.sh for the same fix).
GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-}"
FRONTEND_GOOGLE_CLIENT_ID="${FRONTEND_GOOGLE_CLIENT_ID:-${GOOGLE_CLIENT_ID%%,*}}"
ADMIN_EMAILS="${ADMIN_EMAILS:-}"
RECAPTCHA_SITE_KEY="${RECAPTCHA_SITE_KEY:-}"
RECAPTCHA_SECRET_KEY="${RECAPTCHA_SECRET_KEY:-}"
RECAPTCHA_SCORE_THRESHOLD="${RECAPTCHA_SCORE_THRESHOLD:-0.5}"
RECAPTCHA_EXPECTED_ACTION="${RECAPTCHA_EXPECTED_ACTION:-render_video}"
# USD checkout (needs international payments enabled on the RazorPay account).
BILLING_USD_ENABLED="${BILLING_USD_ENABLED:-true}"

BACKEND_PORT="${BACKEND_PORT:-8001}"
RENDER_PORT="${RENDER_PORT:-4001}"
WEB_ROOT="${WEB_ROOT:-/var/www/invitawedds/web/build}"
ENV_FILE="/etc/${APP_NAME}/backend.env"
RENDER_ENV_FILE="/etc/${APP_NAME}/render.env"

log() { printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

[[ "$(id -u)" -eq 0 ]] || fail "Run this script as root: sudo bash deploy/ubuntu-deploy.sh"
[[ "$STORAGE_BACKEND" == "memory" || "$STORAGE_BACKEND" == "mongodb" ]] || fail "STORAGE_BACKEND must be memory or mongodb"
[[ -d "$SOURCE_DIR" ]] || fail "SOURCE_DIR does not exist: $SOURCE_DIR"

export DEBIAN_FRONTEND=noninteractive

if [[ -z "$FRONTEND_BACKEND_URL" ]]; then
  if [[ "$ENABLE_TLS" == "true" ]]; then
    FRONTEND_BACKEND_URL="https://$DOMAIN"
  else
    FRONTEND_BACKEND_URL="http://$DOMAIN"
  fi
fi
if [[ -z "$CORS_ORIGINS" ]]; then
  CORS_ORIGINS="https://$DOMAIN,http://$DOMAIN"
fi

log "Installing OS packages"
apt-get update
apt-get install -y \
  git nginx python3 python3-venv python3-pip nodejs rsync curl ffmpeg \
  fonts-noto-color-emoji \
  libnss3 libnspr4 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
  libx11-xcb1 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
  libxss1 libxshmfence1 libgbm1 libasound2 libpango-1.0-0 libcairo2 libgtk-3-0

command -v node >/dev/null 2>&1 || fail "Node.js is not installed"
command -v npm >/dev/null 2>&1 || fail "npm is not available with the installed Node.js package"
log "Using Node.js $(node --version) and npm $(npm --version)"

if [[ -n "$REPO_URL" ]]; then
  log "Syncing source from $REPO_URL"
  mkdir -p "$(dirname "$APP_DIR")"
  if [[ -d "$APP_DIR/.git" ]]; then
    git -C "$APP_DIR" fetch origin "$BRANCH"
    git -C "$APP_DIR" checkout "$BRANCH"
    git -C "$APP_DIR" pull --ff-only origin "$BRANCH"
  else
    if [[ -e "$APP_DIR" ]] && [[ -n "$(find "$APP_DIR" -mindepth 1 -maxdepth 1 -print -quit)" ]]; then
      fail "APP_DIR exists and is not an empty Git checkout: $APP_DIR"
    fi
    git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  fi
else
  if [[ "$(realpath -m "$SOURCE_DIR")" == "$(realpath -m "$APP_DIR")" ]]; then
    log "Using application source already present at $APP_DIR"
  else
    log "Syncing source from $SOURCE_DIR"
    mkdir -p "$APP_DIR"
    rsync -a --exclude '.git' --exclude 'backend/.venv' --exclude 'frontend/node_modules' --exclude 'render-service/node_modules' "$SOURCE_DIR/" "$APP_DIR/"
  fi
fi

log "Creating service account and directories"
if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "/var/lib/${APP_NAME}" --create-home --shell /usr/sbin/nologin "$APP_USER"
fi
mkdir -p "/etc/${APP_NAME}" "$WEB_ROOT" "$APP_DIR/backend/uploads" "$APP_DIR/backend/renders"
chown -R "$APP_USER:$APP_USER" "/var/lib/${APP_NAME}" "$APP_DIR" "/etc/${APP_NAME}"

log "Installing backend dependencies"
runuser -u "$APP_USER" -- bash -lc "cd '$APP_DIR/backend' && python3 -m venv .venv && .venv/bin/pip install --upgrade pip && .venv/bin/pip install -r requirements.txt"

log "Installing renderer dependencies"
runuser -u "$APP_USER" -- bash -lc "cd '$APP_DIR/render-service' && npm install --legacy-peer-deps"

log "Building frontend"
runuser -u "$APP_USER" -- bash -lc "cd '$APP_DIR/frontend' && npm install --legacy-peer-deps && REACT_APP_BACKEND_URL='$FRONTEND_BACKEND_URL' REACT_APP_GOOGLE_CLIENT_ID='$FRONTEND_GOOGLE_CLIENT_ID' REACT_APP_ADMIN_EMAILS='$ADMIN_EMAILS' REACT_APP_RECAPTCHA_SITE_KEY='$RECAPTCHA_SITE_KEY' npm run build"
rm -rf "$WEB_ROOT"
mkdir -p "$WEB_ROOT"
cp -a "$APP_DIR/frontend/build/." "$WEB_ROOT/"
chown -R "$APP_USER:$APP_USER" "$(dirname "$WEB_ROOT")"

log "Writing backend configuration"
cat > "$ENV_FILE" <<EOF
STORAGE_BACKEND=$STORAGE_BACKEND
MONGO_URL=$MONGO_URL
DB_NAME=$DB_NAME
RENDER_SERVICE_URL=http://127.0.0.1:$RENDER_PORT
INTERNAL_BASE_URL=http://127.0.0.1:$BACKEND_PORT
CORS_ORIGINS=$CORS_ORIGINS
GOOGLE_CLIENT_ID=$GOOGLE_CLIENT_ID
ADMIN_EMAILS=$ADMIN_EMAILS
RECAPTCHA_SITE_KEY=$RECAPTCHA_SITE_KEY
RECAPTCHA_SECRET_KEY=$RECAPTCHA_SECRET_KEY
RECAPTCHA_SCORE_THRESHOLD=$RECAPTCHA_SCORE_THRESHOLD
RECAPTCHA_EXPECTED_ACTION=$RECAPTCHA_EXPECTED_ACTION
BILLING_USD_ENABLED=$BILLING_USD_ENABLED
# AI videos (optional): add your Anthropic key to enable the Claude director.
ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY:-}
# Saved videos (optional): cloudinary://<api_key>:<api_secret>@<cloud_name>
CLOUDINARY_URL=${CLOUDINARY_URL:-}
EOF

cat > "$RENDER_ENV_FILE" <<EOF
PORT=$RENDER_PORT
EOF
chown root:"$APP_USER" "$ENV_FILE" "$RENDER_ENV_FILE"
chmod 640 "$ENV_FILE" "$RENDER_ENV_FILE"

log "Writing systemd services"
cat > "/etc/systemd/system/${SERVICE_NAME}-backend.service" <<EOF
[Unit]
Description=InvitaWedds Wedding Video API
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR/backend
EnvironmentFile=$ENV_FILE
ExecStart=$APP_DIR/backend/.venv/bin/uvicorn server:app --host 127.0.0.1 --port $BACKEND_PORT
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

cat > "/etc/systemd/system/${SERVICE_NAME}-render.service" <<EOF
[Unit]
Description=InvitaWedds Remotion Render Service
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR/render-service
EnvironmentFile=$RENDER_ENV_FILE
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=false

[Install]
WantedBy=multi-user.target
EOF

log "Writing isolated Nginx configuration for $DOMAIN"
cat > "/etc/nginx/conf.d/${APP_NAME}.conf" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $LEGACY_DOMAIN www.$LEGACY_DOMAIN;

    return 301 http://$DOMAIN\$request_uri;
}

server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;

    client_max_body_size 50M;
    root $WEB_ROOT;
    index index.html;

    location = /api {
        proxy_pass http://127.0.0.1:$BACKEND_PORT/api/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 900s;
        proxy_send_timeout 900s;
    }

    location ^~ /api/ {
        proxy_pass http://127.0.0.1:$BACKEND_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 900s;
        proxy_send_timeout 900s;
    }

    location ~* \.(?:js|css|png|jpg|jpeg|gif|ico|svg|webp|woff2?|ttf|json|webm|mp4)$ {
        access_log off;
        expires 7d;
        add_header Cache-Control "public";
        try_files \$uri =404;
    }

    # Public React routes with their own prebuilt HTML (title, canonical,
    # structured data and a static copy of the page; see frontend/route-pages).
    # Without it, crawlers get the homepage's HTML here and flag duplicates.
    location ~ ^/(pricing|about|contact|privacy)/?\$ {
        try_files /\$1/index.html /index.html;
    }

    # Sign-in-gated, account and admin React routes: served, but kept out of search.
    location ~ ^/(login|create-video|create/ai|create/new-year|my-downloads|my-orders|admin(/[a-z-]+)?)/?\$ {
        add_header X-Robots-Tag "noindex, follow" always;
        # Not "try_files \$uri /index.html": a last argument is an internal
        # redirect to another location, which drops this add_header.
        # /create/new-year has its own prebuilt HTML; the rest use the app shell.
        try_files /\$1/index.html /index.html =404;
    }

    # Everything else is a real file/directory or a real 404. The 404 response
    # body is the React app, which renders its "page not found" screen.
    error_page 404 /index.html;
    location / {
        try_files \$uri \$uri/ =404;
    }
}
EOF

nginx -t
systemctl daemon-reload
systemctl enable --now "${SERVICE_NAME}-render.service" "${SERVICE_NAME}-backend.service"
systemctl restart "${SERVICE_NAME}-render.service" "${SERVICE_NAME}-backend.service"

if [[ "$ENABLE_TLS" == "true" ]]; then
  if [[ -z "$CERTBOT_EMAIL" ]]; then
    log "ENABLE_TLS=true but CERTBOT_EMAIL is empty; install is complete with HTTP only"
    log "Run: certbot --nginx -d $DOMAIN"
  else
    log "Installing HTTPS certificate for $DOMAIN"
    apt-get install -y certbot python3-certbot-nginx
    certbot_args=()
    for certbot_domain in $CERTBOT_DOMAINS; do
      certbot_args+=(--domain "$certbot_domain")
    done
    certbot --nginx --non-interactive --agree-tos --redirect -m "$CERTBOT_EMAIL" "${certbot_args[@]}"
  fi
fi

log "Deployment complete"
printf 'Web URL:       %s\n' "$FRONTEND_BACKEND_URL"
printf 'Storage mode:  %s\n' "$STORAGE_BACKEND"
printf 'Health check:  curl -fsS http://127.0.0.1:%s/api/health\n' "$BACKEND_PORT"
printf 'Logs:          journalctl -u %s-backend -u %s-render -f\n' "$SERVICE_NAME" "$SERVICE_NAME"
