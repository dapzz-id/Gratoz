#!/usr/bin/env bash
set -euo pipefail

# One-command updater untuk VPS Production (/var/www/gratoz-prod).
# Cara pakai:
#   /var/www/gratoz-prod/scripts/deploy-gratoz-prod.sh
# Opsi:
#   --force-npm   : Paksa jalankan `npm ci` meskipun package-lock.json tidak berubah

APP_DIR="/var/www/gratoz-prod"
RESOLVED_SCRIPT="$(readlink -f "${BASH_SOURCE[0]}" 2>/dev/null || echo "${BASH_SOURCE[0]}")"
SCRIPT_DIR="$(cd "$(dirname "$RESOLVED_SCRIPT")" && pwd)"
if [ ! -f "$SCRIPT_DIR/lib-deploy-vps.sh" ] && [ -f "$APP_DIR/scripts/lib-deploy-vps.sh" ]; then
  SCRIPT_DIR="$APP_DIR/scripts"
fi
FORCE_NPM=false

for arg in "$@"; do
  case "$arg" in
    --force-npm) FORCE_NPM=true ;;
    *) echo "Argumen tidak dikenal: $arg" >&2; exit 1 ;;
  esac
done

if [ ! -d "$APP_DIR/.git" ]; then
  echo "ERROR: $APP_DIR bukan git repository." >&2
  exit 1
fi

cd "$APP_DIR"
git config --global --add safe.directory "$APP_DIR" >/dev/null 2>&1 || true

echo "============================================================"
echo "[1/5] Pull GitLab main & merge ke branch prod (passphrase VPS)"
echo "============================================================"
git fetch --all --prune
git checkout main
git pull origin main
git checkout prod
git merge main

# Source helper setelah git pull agar perubahan script deploy langsung aktif di run yang sama
if [ ! -f "$SCRIPT_DIR/lib-deploy-vps.sh" ] && [ -f "$APP_DIR/scripts/lib-deploy-vps.sh" ]; then
  SCRIPT_DIR="$APP_DIR/scripts"
fi
# shellcheck source=scripts/lib-deploy-vps.sh
source "$SCRIPT_DIR/lib-deploy-vps.sh"

deploy_gratoz_backend_and_frontend \
  "$APP_DIR" \
  "https://gratoz.com" \
  "https://api.gratoz.com/api/v1" \
  "gratoz.com" \
  "/etc/nginx/sites-available/gratoz.com" \
  "$FORCE_NPM" \
  "production" \
  "gratoz.com"

echo "============================================================"
echo "[5/5] Verifikasi Endpoint Production"
echo "============================================================"
printf "  Health API      : "
curl -s -o /dev/null -w "%{http_code}\n" https://api.gratoz.com/api/v1/health || true
printf "  Robots Frontend : "
curl -s -o /dev/null -w "%{http_code}\n" https://gratoz.com/robots.txt || true
printf "  Sitemap XML     : "
curl -s -o /dev/null -w "%{http_code}\n" https://gratoz.com/sitemap.xml || true

echo ""
echo "Deploy GRATOZ PRODUCTION selesai!"
