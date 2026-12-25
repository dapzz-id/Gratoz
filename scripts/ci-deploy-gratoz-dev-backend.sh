#!/usr/bin/env bash
set -euo pipefail

DEPLOY_SHA="${1:-}"
APP_DIR="/var/www/gratoz-dev"
BACKEND_DIR="$APP_DIR/backend"

if [ ! -d "$APP_DIR/.git" ]; then
  echo "ERROR: $APP_DIR bukan git repository. Jalankan setup awal VPS terlebih dahulu." >&2
  exit 1
fi

cd "$APP_DIR"
git config --global --add safe.directory "$APP_DIR" >/dev/null 2>&1 || true

echo "[1/5] Fetching & resetting to ${DEPLOY_SHA:-origin/main}..."
git fetch origin main --prune
if [ -n "$DEPLOY_SHA" ]; then
  git checkout -f "$DEPLOY_SHA"
else
  git checkout -f origin/main
fi

cd "$BACKEND_DIR"

echo "[2/5] Installing Composer dependencies..."
export COMPOSER_ALLOW_SUPERUSER=1
composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader

echo "[3/5] Running database migrations..."
php artisan migrate --force

echo "[4/5] Refreshing Laravel caches & storage link..."
php artisan storage:link >/dev/null 2>&1 || true
php artisan optimize:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "[5/5] Fixing permissions & reloading PHP-FPM..."
chown -R www-data:www-data "$BACKEND_DIR/storage" "$BACKEND_DIR/bootstrap/cache"
chmod -R ug+rwx "$BACKEND_DIR/storage" "$BACKEND_DIR/bootstrap/cache"

if [ -f "$BACKEND_DIR/database/database.sqlite" ]; then
  chown www-data:www-data "$BACKEND_DIR/database" "$BACKEND_DIR/database/database.sqlite"
  chmod 775 "$BACKEND_DIR/database"
  chmod 664 "$BACKEND_DIR/database/database.sqlite"
fi

for svc in php8.3-fpm php8.4-fpm; do
  if systemctl is-active --quiet "$svc"; then
    systemctl reload "$svc"
    echo "Reloaded $svc"
    break
  fi
done

echo "Gratoz DEV backend deployed successfully (${DEPLOY_SHA:-main})."
