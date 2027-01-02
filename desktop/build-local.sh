#!/usr/bin/env bash
# Bouwt lokaal de macOS desktop-installer (.dmg, .zip, blockmaps en latest-mac.yml) op een tijdelijke APFS-schijfkopie.
# Kost €0 cloud-CI en schrijft geen grote bestanden naar interne schijf / (werkt ook naast een externe exFAT-schijf).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
VER="$(node -p "require('$SCRIPT_DIR/package.json').version")"
# naam van de app en begin van de bestandsnaam komen uit package.json: het bouwprogramma (tools/bouwer) kan daar een andere release van maken
NAAM="$(node -p "require('$SCRIPT_DIR/package.json').build.productName")"
KOP="$(node -p "require('$SCRIPT_DIR/package.json').build.mac.artifactName.split('-\${')[0]")"
SPARSE="$ROOT_DIR/../ng-build-tmp.sparseimage"
MNT="/Volumes/NgBuild"

echo "=== $NAAM macOS arm64 lokale build (v${VER}) ==="
hdiutil detach "$MNT" -force >/dev/null 2>&1 || true
rm -f "$SPARSE"
hdiutil create -size 5000m -fs APFS -volname NgBuild -type SPARSE "$SPARSE" >/dev/null
hdiutil attach "$SPARSE" -mountpoint "$MNT" >/dev/null
mkdir -p "$MNT/out" "$MNT/tmp" "$MNT/cache"

cleanup() {
  hdiutil detach "$MNT" -force >/dev/null 2>&1 || true
  rm -f "$SPARSE"
}
trap cleanup EXIT

cd "$SCRIPT_DIR"
find . "$ROOT_DIR/game" -maxdepth 4 -name '._*' -delete

# eigen proefkopieën van steden gaan niet mee
LOS="$(node "$ROOT_DIR/tools/losse-steden.mjs")" SCRIPT_DIR="$SCRIPT_DIR" MNT="$MNT" node - <<'NODE'
const fs = require('fs');
const pkg = require(process.env.SCRIPT_DIR + '/package.json');
const cfg = Object.assign({}, pkg.build, {
  directories: Object.assign({}, pkg.build.directories, { output: process.env.MNT + '/out' }),
  mac: Object.assign({}, pkg.build.mac, {
    target: [
      { target: 'zip', arch: ['arm64'] },
    ],
  }),
});
for (const id of process.env.LOS.split('\n').filter(Boolean)) cfg.extraResources[0].filter.push('!steden/' + id + '/**');
fs.writeFileSync(process.env.MNT + '/local-config.json', JSON.stringify(cfg, null, 2));
NODE

TMPDIR="$MNT/tmp" ELECTRON_BUILDER_CACHE="$MNT/cache" CSC_IDENTITY_AUTO_DISCOVERY=false \
  npx electron-builder --mac --arm64 --publish never --config "$MNT/local-config.json"

if [ -x "$MNT/out/mac-arm64/$NAAM.app/Contents/MacOS/$NAAM" ]; then
  echo "=== Smoke-test mac-arm64 ==="
  "$MNT/out/mac-arm64/$NAAM.app/Contents/MacOS/$NAAM" --smoke-test 2>&1 &
  PID=$!
  sleep 5
  kill "$PID" >/dev/null 2>&1 || true
  wait "$PID" >/dev/null 2>&1 || true
fi

# De dmg maken we zelf: in die van electron-builder stonden op macOS 27 soms stukken vol nullen, terwijl hdiutil verify hem goed vond.
# Daarom ook elk bestand in de dmg vergelijken met de app.
DMG="$MNT/out/$KOP-${VER}-mac-arm64.dmg"
mkdir -p "$MNT/schijf"
mv "$MNT/out/mac-arm64/$NAAM.app" "$MNT/schijf/"
ln -s /Applications "$MNT/schijf/Applications"
zelfde() {
  hdiutil verify "$DMG" >/dev/null 2>&1 || return 1
  local kijk uit=0
  kijk="$(hdiutil attach "$DMG" -nobrowse -readonly 2>/dev/null | grep -o '/Volumes/.*' | head -1)"
  [ -n "$kijk" ] || { echo "de dmg gaat niet open"; return 1; }
  node "$SCRIPT_DIR/zelfde.mjs" "$MNT/schijf/$NAAM.app" "$kijk/$NAAM.app" || uit=1
  hdiutil detach "$kijk" -force >/dev/null 2>&1
  return $uit
}
POGING=1
until hdiutil create -ov -volname "$NAAM $VER" -srcfolder "$MNT/schijf" -format UDZO -imagekey zlib-level=9 "$DMG" >/dev/null 2>&1 && zelfde; do
  [ "$POGING" -lt 4 ] || { echo "FOUT: de dmg kwam vier keer beschadigd uit het maken."; exit 1; }
  POGING=$((POGING + 1))
  echo "=== De dmg is beschadigd; poging $POGING ==="
done

mkdir -p "$SCRIPT_DIR/release"
rm -f "$SCRIPT_DIR/release/$KOP-${VER}-mac-arm64."* "$SCRIPT_DIR/release/latest-mac.yml"
cp -f "$MNT/out/$KOP-${VER}-mac-arm64."* "$SCRIPT_DIR/release/"
hdiutil verify "$SCRIPT_DIR/release/$KOP-${VER}-mac-arm64.dmg" >/dev/null 2>&1 || { echo "FOUT: de dmg is bij het kopiëren beschadigd. Bouw opnieuw."; exit 1; }

VER="$VER" KOP="$KOP" REL_DIR="$SCRIPT_DIR/release" node - <<'NODE'
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const dir = process.env.REL_DIR;
const ver = process.env.VER;
const files = [
  process.env.KOP + '-' + ver + '-mac-arm64.zip',
  process.env.KOP + '-' + ver + '-mac-arm64.dmg',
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
