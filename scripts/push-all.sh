#!/usr/bin/env bash
set -euo pipefail

# Push branch main dari komputer lokal ke GitHub (DEV) dan GitLab (PROD).
# Tetap meminta passphrase SSH masing-masing remote sesuai konfigurasi keamanan.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$REPO_DIR"

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$CURRENT_BRANCH" != "main" ]; then
  echo "ERROR: Anda sedang di branch '$CURRENT_BRANCH'. Pindah ke 'main' terlebih dahulu." >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "PERINGATAN: Masih ada perubahan lokal yang belum di-commit:"
  git status --short
  echo ""
  read -r -p "Lanjutkan push commit yang sudah ada? [y/N] " REPLY
  case "$REPLY" in
    [yY]|[yY][eE][sS]) ;;
    *) echo "Dibatalkan."; exit 1 ;;
  esac
fi

echo "[1/2] Pushing ke GitHub (origin main -> auto-deploy DEV)..."
git push origin main

echo "[2/2] Pushing ke GitLab (gitlab main -> siap tarik ke PROD)..."
git push gitlab main

echo ""
echo "Selesai! Sekarang di VPS Production jalankan: /var/www/gratoz-prod/scripts/deploy-gratoz-prod.sh"
