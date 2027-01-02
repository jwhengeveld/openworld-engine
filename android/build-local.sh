#!/usr/bin/env bash
# Bouwt lokaal op een Mac de Android-APK (debug) op een tijdelijke APFS-schijfkopie: op een exFAT-schijf valt Gradle over ._-bestanden.
# Nodig: ANDROID_HOME, een JAVA_HOME met Java 17 tot 21, en eerst `npm install` in android/.
# LICHT=1 bouwt de lichte app: alles behalve de steden (licht.mjs); die haalt de speler zelf op uit het aanbod.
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
# eigen proefkopieën van steden gaan niet mee
node "$ROOT/tools/losse-steden.mjs" | while read -r s; do rm -rf "$MNT/work/dist/android-web/steden/${s:?}"; done
rsync -a --exclude='._*' --exclude='/android' --exclude='/release' "$ROOT/android/" "$MNT/android/"
if [ -n "${LICHT:-}" ]; then node "$MNT/android/licht.mjs" "$MNT/work/dist/android-web"; APK="OpenworldEngine-$VER-android-licht.apk"; else APK="OpenworldEngine-Nieuwegein-$VER-android.apk"; fi
cd "$MNT/android"
npx cap add android
npx cap sync android
node pas-aan.mjs
cd android && ./gradlew assembleDebug
# de volle en de lichte APK staan naast elkaar; alleen een oudere van dezelfde soort gaat weg
mkdir -p "$ROOT/android/release"
if [ -n "${LICHT:-}" ]; then rm -f "$ROOT/android/release/"*-android-licht.apk; else rm -f "$ROOT/android/release/"*-android.apk; fi
cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/android/release/$APK"
echo "$ROOT/android/release/$APK"
echo "=== Klaar ==="
