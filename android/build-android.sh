#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
WEB_OUT="$ROOT/work/dist/android-web"

echo "[android] Kopieer game/ zonder ._* naar $WEB_OUT..."
rm -rf "$WEB_OUT"
mkdir -p "$WEB_OUT"
rsync -a --exclude='._*' --exclude='proef*.html' "$ROOT/game/" "$WEB_OUT/"
# LICHT=1: de lichte app, zonder de steden (licht.mjs)
if [ -n "${LICHT:-}" ]; then node "$ANDROID_DIR/licht.mjs" "$WEB_OUT"; fi

if [ ! -d "$ANDROID_DIR/node_modules" ]; then
  echo "[android] node_modules ontbreekt in android/. Voer eerst uit: cd android && npm install"
  exit 0
fi

cd "$ANDROID_DIR"
if [ ! -d "$ANDROID_DIR/android" ]; then
  npx cap add android
fi
npx cap sync android
node pas-aan.mjs

if [ -x "$ANDROID_DIR/android/gradlew" ] && [ -n "${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}" ]; then
  echo "[android] Bouw debug APK..."
  (cd "$ANDROID_DIR/android" && ./gradlew assembleDebug)
  echo "[android] APK klaar: android/android/app/build/outputs/apk/debug/app-debug.apk"
else
  echo "[android] Capacitor gesynct. Stel ANDROID_HOME in of open met: npm run open"
fi
