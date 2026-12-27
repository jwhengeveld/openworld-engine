#!/usr/bin/env bash
# Bouwt lokaal de macOS desktop-installer (.dmg, .zip, blockmaps en latest-mac.yml) op een tijdelijke APFS-schijfkopie.
# Kost €0 cloud-CI en schrijft geen grote bestanden naar interne schijf / (werkt veilig naast exFAT /Volumes/JWH).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
VER="$(node -p "require('$SCRIPT_DIR/package.json').version")"
SPARSE="$ROOT_DIR/../ng-build-tmp.sparseimage"
MNT="/Volumes/NgBuild"

echo "=== Nieuwegein macOS arm64 lokale build (v${VER}) ==="
hdiutil detach "$MNT" -force >/dev/null 2>&1 || true
rm -f "$SPARSE"
hdiutil create -size 2500m -fs APFS -volname NgBuild -type SPARSE "$SPARSE" >/dev/null
hdiutil attach "$SPARSE" -mountpoint "$MNT" >/dev/null
mkdir -p "$MNT/out" "$MNT/tmp" "$MNT/cache"

cleanup() {
  hdiutil detach "$MNT" -force >/dev/null 2>&1 || true
  rm -f "$SPARSE"
}
trap cleanup EXIT

cd "$SCRIPT_DIR"
find . "$ROOT_DIR/game" -maxdepth 4 -name '._*' -delete

TMPDIR="$MNT/tmp" ELECTRON_BUILDER_CACHE="$MNT/cache" CSC_IDENTITY_AUTO_DISCOVERY=false \
  npx electron-builder --mac dmg zip --arm64 --publish never \
  -c.directories.output="$MNT/out" \
  -c.mac.target='[{"target":"dmg","arch":["arm64"]},{"target":"zip","arch":["arm64"]}]'

if [ -x "$MNT/out/mac-arm64/Nieuwegein.app/Contents/MacOS/Nieuwegein" ]; then
  echo "=== Smoke-test mac-arm64 ==="
  "$MNT/out/mac-arm64/Nieuwegein.app/Contents/MacOS/Nieuwegein" --smoke-test 2>&1 &
  PID=$!
  sleep 5
  kill "$PID" >/dev/null 2>&1 || true
  wait "$PID" >/dev/null 2>&1 || true
fi

mkdir -p "$SCRIPT_DIR/release"
rm -f "$SCRIPT_DIR/release/Nieuwegein-${VER}-mac-arm64."* "$SCRIPT_DIR/release/latest-mac.yml"
cp -f "$MNT/out/Nieuwegein-${VER}-mac-arm64."* "$SCRIPT_DIR/release/"

VER="$VER" REL_DIR="$SCRIPT_DIR/release" node - <<'NODE'
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const dir = process.env.REL_DIR;
const ver = process.env.VER;
const files = [
  'Nieuwegein-' + ver + '-mac-arm64.zip',
  'Nieuwegein-' + ver + '-mac-arm64.dmg',
].filter(f => fs.existsSync(path.join(dir, f)));
const entries = files.map(f => {
  const buf = fs.readFileSync(path.join(dir, f));
  return {
    url: f,
    sha512: crypto.createHash('sha512').update(buf).digest('base64'),
    size: buf.length,
  };
});
const primary = entries[0];
const yml = [
  'version: ' + ver,
  'files:',
  ...entries.map(e => '  - url: ' + e.url + '\n    sha512: ' + e.sha512 + '\n    size: ' + e.size),
  'path: ' + primary.url,
  'sha512: ' + primary.sha512,
  'releaseDate: ' + JSON.stringify(new Date().toISOString()),
  '',
].join('\n');
fs.writeFileSync(path.join(dir, 'latest-mac.yml'), yml);
console.log('Wrote latest-mac.yml for v' + ver);
NODE

ls -lh "$SCRIPT_DIR/release/"
echo "=== Klaar: $SCRIPT_DIR/release/ ==="
