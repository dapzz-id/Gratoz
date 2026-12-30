#!/usr/bin/env bash
set -euo pipefail

# Build helper Android DEV / PROD untuk GRATOZ Mobile.
# Pemakaian:
#   bash ./scripts/build-android.sh <dev|prod> <apk|aab|debug> [--no-bump|--bump]
#
# Catatan:
#   Secara default, `prod aab` otomatis menaikkan `versionCode` (+1) dan patch `version`
#   (misal 1.0.6 -> 1.0.7, vc7 -> vc8) agar tidak tertolak "Kode versi sudah digunakan"
#   di Google Play Console. Gunakan `--no-bump` jika tidak ingin menaikkan versi.

ENV_TARGET="${1:-}"
FORMAT="${2:-apk}"
EXTRA_FLAG="${3:-}"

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
    echo "Pemakaian: $0 <dev|prod> <apk|aab|debug> [--no-bump|--bump]" >&2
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

SHOULD_BUMP="false"
if [ "$ENV_TARGET" = "prod" ] && [ "$FORMAT" = "aab" ]; then
  SHOULD_BUMP="true"
fi
if [ "$EXTRA_FLAG" = "--no-bump" ]; then
  SHOULD_BUMP="false"
elif [ "$EXTRA_FLAG" = "--bump" ]; then
  SHOULD_BUMP="true"
elif [ -n "$EXTRA_FLAG" ]; then
  echo "Opsi tidak dikenal: $EXTRA_FLAG (gunakan --no-bump atau --bump)" >&2
  exit 1
fi

if [ ! -d "$ANDROID_DIR" ]; then
  echo "ERROR: Folder $ANDROID_DIR tidak ditemukan." >&2
  exit 1
fi

# Update versionCode & versionName serentak di app.json, package.json, package-lock.json, dan build.gradle
apply_mobile_version() {
  local target_version="$1"
  local target_vc="$2"
  node - "$MOBILE_DIR" "$target_version" "$target_vc" <<'NODE'
const fs = require('fs');
const path = require('path');
const [mobileDir, version, vcStr] = process.argv.slice(2);
const vc = Number(vcStr);

const appJsonPath = path.join(mobileDir, 'app.json');
const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
appJson.expo.version = version;
appJson.expo.android.versionCode = vc;
fs.writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2) + '\n');

const pkgPath = path.join(mobileDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.version = version;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

const lockPath = path.join(mobileDir, 'package-lock.json');
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  lock.version = version;
  if (lock.packages && lock.packages['']) {
    lock.packages[''].version = version;
  }
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
}

const gradlePath = path.join(mobileDir, 'android/app/build.gradle');
let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${vc}`);
gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${version}"`);
fs.writeFileSync(gradlePath, gradle);
NODE
}

ORIG_VERSION="$(node -p "require('$MOBILE_DIR/app.json').expo.version")"
ORIG_VERSION_CODE="$(node -p "require('$MOBILE_DIR/app.json').expo.android.versionCode")"

BUMP_APPLIED="false"
restore_versions_on_failure() {
  local exit_code=$?
  if [ "$exit_code" -ne 0 ] && [ "$BUMP_APPLIED" = "true" ]; then
    echo ""
    echo "Build gagal (exit $exit_code) — mengembalikan versi ke v${ORIG_VERSION} (vc${ORIG_VERSION_CODE})..." >&2
    apply_mobile_version "$ORIG_VERSION" "$ORIG_VERSION_CODE"
  fi
}
trap restore_versions_on_failure EXIT

if [ "$SHOULD_BUMP" = "true" ]; then
  NEXT_PAIR="$(node -e "
    const [v, vc] = process.argv.slice(1);
    const [ma = 1, mi = 0, pa = 0] = String(v).split('.').map(Number);
    console.log(\`\${ma}.\${mi}.\${pa + 1} \${Number(vc) + 1}\`);
  " "$ORIG_VERSION" "$ORIG_VERSION_CODE")"
  read -r NEXT_VERSION NEXT_VC <<< "$NEXT_PAIR"
  apply_mobile_version "$NEXT_VERSION" "$NEXT_VC"
  BUMP_APPLIED="true"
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
if [ "$BUMP_APPLIED" = "true" ]; then
  echo "  Auto-Bump   : v${ORIG_VERSION} (vc${ORIG_VERSION_CODE}) -> v${APP_VERSION} (vc${VERSION_CODE})"
else
  echo "  App Version : v${APP_VERSION} (versionCode ${VERSION_CODE})"
fi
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
BUMP_APPLIED="false"

echo ""
echo "Selesai!"
echo "  Output Gradle : $SRC_ARTIFACT"
echo "  Siap pakai    : $DEST_FILE ($(du -h "$DEST_FILE" | cut -f1))"
if [ "$ENV_TARGET" = "prod" ] && [ "$FORMAT" = "aab" ]; then
  echo "  Catatan Git   : versi app dinaikkan ke v${APP_VERSION} (vc${VERSION_CODE}); commit jika ingin tersimpan di repo."
fi
