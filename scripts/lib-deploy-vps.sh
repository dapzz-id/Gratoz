#!/usr/bin/env bash
set -euo pipefail

# Shared helper untuk script deploy GRATOZ di VPS (dipanggil oleh deploy-gratoz-prod.sh & deploy-gratoz-dev.sh).

ensure_env_key() {
  local env_file="$1"
  local key="$2"
  local val="$3"
  if ! grep -q "^${key}=" "$env_file"; then
    echo "${key}=${val}" >> "$env_file"
    echo "  + Menambahkan ${key} ke .env"
  fi
}

deploy_gratoz_backend_and_frontend() {
  local app_dir="$1"
  local site_url="$2"
  local api_url="$3"
  local domain_host="$4"
  local nginx_site="$5"
  local force_npm="${6:-false}"
  local fluxpay_env="${7:-sandbox}"
  local default_auth_domain="${8:-}"

  local backend_dir="$app_dir/backend"
  local frontend_dir="$app_dir/frontend"

  echo "============================================================"
  echo "[2/5] Update Backend Laravel ($backend_dir)"
  echo "============================================================"
  cd "$backend_dir"

  ensure_env_key ".env" "FRONTEND_URL" "$site_url"
  ensure_env_key ".env" "ACCESS_TOKEN_TTL_MINUTES" "15"
  ensure_env_key ".env" "REFRESH_TOKEN_TTL_DAYS" "365"
  ensure_env_key ".env" "FLUXPAY_ENV" "$fluxpay_env"
  ensure_env_key ".env" "FLUXPAY_MIN_TOPUP" "2000"

  export COMPOSER_ALLOW_SUPERUSER=1
  composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader
  php artisan migrate --force
  php artisan storage:link >/dev/null 2>&1 || true
  php artisan optimize:clear
  php artisan config:cache
  php artisan route:cache
  php artisan view:cache
  chown -R www-data:www-data "$backend_dir/storage" "$backend_dir/bootstrap/cache"
  chmod -R ug+rwx "$backend_dir/storage" "$backend_dir/bootstrap/cache"

  echo "============================================================"
  echo "[3/5] Build Frontend React/Vite ($frontend_dir)"
  echo "============================================================"
  cd "$frontend_dir"

  local lock_hash_file="node_modules/.gratoz-lock-hash"
  local current_lock_hash
  local saved_lock_hash=""
  current_lock_hash="$(sha256sum package-lock.json | awk '{print $1}')"
  if [ -f "$lock_hash_file" ]; then
    saved_lock_hash="$(cat "$lock_hash_file" 2>/dev/null || true)"
  fi

  if [ "$force_npm" = "true" ] || [ ! -d "node_modules" ] || [ "$current_lock_hash" != "$saved_lock_hash" ]; then
    echo "  -> Menginstal dependencies (npm ci)..."
    npm ci
    mkdir -p node_modules
    echo "$current_lock_hash" > "$lock_hash_file"
  else
    echo "  -> package-lock.json tidak berubah, melewati npm ci (pakai --force-npm jika perlu)."
  fi

  local auth_domain="${VITE_FIREBASE_AUTH_DOMAIN:-}"
  if [ -z "$auth_domain" ]; then
    if [ -n "$default_auth_domain" ]; then
      auth_domain="$default_auth_domain"
    elif [ -f "$nginx_site" ] && grep -qE "location[[:space:]]+(\^~[[:space:]]+)?/__/auth/" "$nginx_site"; then
      auth_domain="$domain_host"
    else
      auth_domain="$domain_host"
    fi
  fi

  echo "  -> Build dengan VITE_SITE_URL=$site_url | VITE_FIREBASE_AUTH_DOMAIN=$auth_domain"
  VITE_API_URL="$api_url" \
  VITE_SITE_URL="$site_url" \
  VITE_FIREBASE_AUTH_DOMAIN="$auth_domain" \
  npm run build -- --outDir dist_next

  chown -R www-data:www-data dist_next
  chmod -R a+rX dist_next
  rm -rf dist_prev
  if [ -d dist ]; then
    mv dist dist_prev
  fi
  mv dist_next dist
  rm -rf dist_prev

  echo "============================================================"
  echo "[4/5] Reload PHP-FPM & Nginx"
  echo "============================================================"
  for svc in php8.4-fpm php8.3-fpm; do
    if systemctl is-active --quiet "$svc"; then
      systemctl reload "$svc"
      echo "  -> Reloaded $svc"
      break
    fi
  done

  if command -v nginx >/dev/null 2>&1; then
    nginx -t && systemctl reload nginx
  fi
}
