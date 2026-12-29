#!/usr/bin/env bash
# Bouwt lokaal op een Mac de Android-APK (debug) op een tijdelijke APFS-schijfkopie: op een exFAT-schijf valt Gradle over ._-bestanden.
# Nodig: ANDROID_HOME, een JAVA_HOME met Java 17 tot 21, en eerst `npm install` in android/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VER="$(node -p "require('$ROOT/game/engine/versie.json').versie")"
SPARSE="$ROOT/../ng-android-tmp.sparseimage"; MNT="/Volumes/NgAndroid"
hdiutil detach "$MNT" -force >/dev/null 2>&1 || true; rm -f "$SPARSE"
hdiutil create -size 4000m -fs APFS -volname NgAndroid -type SPARSE "$SPARSE" >/dev/null
hdiutil attach "$SPARSE" -mountpoint "$MNT" >/dev/null
cleanup() { hdiutil detach "$MNT" -force >/dev/null 2>&1 || true; rm -f "$SPARSE"; }
trap cleanup EXIT
mkdir -p "$MNT/work/dist/android-web" "$MNT/android"
rsync -a --exclude='._*' --exclude='proef*.html' "$ROOT/game/" "$MNT/work/dist/android-web/"
rsync -a --exclude='._*' --exclude='/android' "$ROOT/android/" "$MNT/android/"
cd "$MNT/android"
npx cap add android
npx cap sync android
node pas-aan.mjs
cd android && ./gradlew assembleDebug
mkdir -p "$ROOT/android/release"; rm -f "$ROOT/android/release/"*.apk
cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/android/release/OpenworldEngine-Nieuwegein-$VER-android.apk"
echo "=== Klaar ==="
