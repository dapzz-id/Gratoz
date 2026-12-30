#!/usr/bin/env bash
set -euo pipefail

# One-command updater manual untuk VPS DEV (/var/www/gratoz-dev) dari branch origin/main.
# Catatan: GitHub Actions (gratoz-dev.yml) juga otomatis men-deploy DEV setiap push ke origin/main.

APP_DIR="/var/www/gratoz-dev"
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
echo "[1/5] Pull GitHub origin/main ($APP_DIR)"
echo "============================================================"
git fetch origin main --prune
git checkout -f origin/main

# Source helper setelah git checkout agar perubahan script deploy langsung aktif di run yang sama
if [ ! -f "$SCRIPT_DIR/lib-deploy-vps.sh" ] && [ -f "$APP_DIR/scripts/lib-deploy-vps.sh" ]; then
  SCRIPT_DIR="$APP_DIR/scripts"
fi
# shellcheck source=scripts/lib-deploy-vps.sh
source "$SCRIPT_DIR/lib-deploy-vps.sh"

deploy_gratoz_backend_and_frontend \
  "$APP_DIR" \
  "https://dev.gratoz.com" \
  "https://api-dev.gratoz.com/api/v1" \
  "dev.gratoz.com" \
  "/etc/nginx/sites-available/dev.gratoz.com" \
  "$FORCE_NPM" \
  "sandbox" \
  "dev.gratoz.com"

echo "============================================================"
echo "[5/5] Verifikasi Endpoint DEV"
echo "============================================================"
printf "  Health API DEV  : "
curl -s -o /dev/null -w "%{http_code}\n" https://api-dev.gratoz.com/api/v1/health || true
printf "  Frontend DEV    : "
curl -s -o /dev/null -w "%{http_code}\n" https://dev.gratoz.com/ || true

echo ""
echo "Deploy GRATOZ DEV selesai!"
