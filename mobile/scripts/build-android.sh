#!/usr/bin/env bash
set -euo pipefail

# Build helper Android DEV / PROD untuk GRATOZ Mobile.
# Pemakaian:
#   bash ./scripts/build-android.sh <dev|prod> <apk|aab|debug>

ENV_TARGET="${1:-}"
FORMAT="${2:-apk}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ANDROID_DIR="$MOBILE_DIR/android"
OUT_DIR="$MOBILE_DIR/builds"

case "$ENV_TARGET" in
  dev)
    API_URL="https://api-dev.gratoz.com/api/v1"
    ;;
  prod)
    API_URL="https://api.gratoz.com/api/v1"
    ;;
  *)
    echo "Pemakaian: $0 <dev|prod> <apk|aab|debug>" >&2
    exit 1
    ;;
esac

case "$FORMAT" in
  apk)
    GRADLE_TASK="assembleRelease"
    SRC_ARTIFACT="$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"
    EXT="apk"
    ;;
  debug)
    GRADLE_TASK="assembleDebug"
    SRC_ARTIFACT="$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
    EXT="apk"
    ;;
  aab)
    GRADLE_TASK="bundleRelease"
    SRC_ARTIFACT="$ANDROID_DIR/app/build/outputs/bundle/release/app-release.aab"
    EXT="aab"
    ;;
  *)
    echo "Format harus salah satu dari: apk, aab, debug" >&2
    exit 1
    ;;
esac

if [ ! -d "$ANDROID_DIR" ]; then
  echo "ERROR: Folder $ANDROID_DIR tidak ditemukan." >&2
  exit 1
fi

APP_VERSION="$(node -p "require('$MOBILE_DIR/app.json').expo.version")"
VERSION_CODE="$(node -p "require('$MOBILE_DIR/app.json').expo.android.versionCode")"
SUFFIX="${FORMAT}"
if [ "$FORMAT" = "debug" ]; then
  SUFFIX="debug"
fi

mkdir -p "$OUT_DIR"

echo "============================================================"
echo "Build Android GRATOZ"
echo "  Environment : ${ENV_TARGET^^}"
echo "  Format      : ${FORMAT^^} ($GRADLE_TASK)"
echo "  API URL     : $API_URL"
echo "  App Version : v${APP_VERSION} (versionCode ${VERSION_CODE})"
echo "============================================================"

cd "$ANDROID_DIR"

# Bersihkan bundle JS & output sebelumnya agar environment DEV/PROD tidak tertukar di cache
rm -rf app/build/generated/assets/react app/build/intermediates/sourcemaps/react
if [ "$FORMAT" = "aab" ]; then
  rm -rf app/build/outputs/bundle
elif [ "$FORMAT" = "debug" ]; then
  rm -rf app/build/outputs/apk/debug
else
  rm -rf app/build/outputs/apk/release
fi

export EXPO_PUBLIC_API_URL="$API_URL"
./gradlew "$GRADLE_TASK" --rerun-tasks

if [ ! -f "$SRC_ARTIFACT" ]; then
  echo "ERROR: Artifact build tidak ditemukan di $SRC_ARTIFACT" >&2
  exit 1
fi

DEST_FILE="$OUT_DIR/gratoz-${ENV_TARGET}-${SUFFIX}-v${APP_VERSION}-vc${VERSION_CODE}.${EXT}"
if [ "$FORMAT" != "debug" ]; then
  DEST_FILE="$OUT_DIR/gratoz-${ENV_TARGET}-v${APP_VERSION}-vc${VERSION_CODE}.${EXT}"
fi

cp -f "$SRC_ARTIFACT" "$DEST_FILE"

echo ""
echo "Selesai!"
echo "  Output Gradle : $SRC_ARTIFACT"
echo "  Siap pakai    : $DEST_FILE ($(du -h "$DEST_FILE" | cut -f1))"
