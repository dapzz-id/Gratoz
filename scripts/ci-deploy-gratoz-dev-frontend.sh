#!/usr/bin/env bash
set -euo pipefail

SRC_DIST="${1:-}"
TARGET_DIST="/var/www/gratoz-dev/frontend/dist"
STAGE_DIST="/var/www/gratoz-dev/frontend/dist_next"

if [ -z "$SRC_DIST" ] || [ ! -f "$SRC_DIST/index.html" ]; then
  echo "ERROR: Build dist tidak valid atau index.html tidak ditemukan di: $SRC_DIST" >&2
  exit 1
fi

echo "[1/2] Staging Vite build ke $STAGE_DIST..."
rm -rf "$STAGE_DIST"
mkdir -p "$STAGE_DIST"
cp -a "$SRC_DIST/." "$STAGE_DIST/"
chown -R www-data:www-data "$STAGE_DIST"
chmod -R a+rX "$STAGE_DIST"

echo "[2/2] Swapping ke $TARGET_DIST..."
rm -rf "$TARGET_DIST"
mv "$STAGE_DIST" "$TARGET_DIST"

echo "Gratoz DEV frontend deployed successfully to $TARGET_DIST."
