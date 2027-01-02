#!/usr/bin/env bash
# Bouwt lokaal op een Mac de Windows x64-installer (.exe, blockmap en latest.yml) op een tijdelijke APFS-schijfkopie, net als build-local.sh.
# De gereedschapsset nsis 1.2.1 is nodig op een Mac met Apple-chip: de oude draait alleen op Intel.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"; ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
VER="$(node -p "require('$SCRIPT_DIR/package.json').version")"
SPARSE="$ROOT_DIR/../ng-build-tmp.sparseimage"; MNT="/Volumes/NgBuild"
hdiutil detach "$MNT" -force >/dev/null 2>&1 || true; rm -f "$SPARSE"
hdiutil create -size 2500m -fs APFS -volname NgBuild -type SPARSE "$SPARSE" >/dev/null
hdiutil attach "$SPARSE" -mountpoint "$MNT" >/dev/null
mkdir -p "$MNT/out" "$MNT/tmp" "$MNT/cache"
cleanup() { hdiutil detach "$MNT" -force >/dev/null 2>&1 || true; rm -f "$SPARSE"; }
trap cleanup EXIT
cd "$SCRIPT_DIR"; find . "$ROOT_DIR/game" -maxdepth 4 -name '._*' -delete
# eigen proefkopieën van steden gaan niet mee
LOS="$(node "$ROOT_DIR/tools/losse-steden.mjs")" SCRIPT_DIR="$SCRIPT_DIR" MNT="$MNT" node - <<'NODE'
const fs = require('fs'); const pkg = require(process.env.SCRIPT_DIR + '/package.json');
const cfg = Object.assign({}, pkg.build, { directories: Object.assign({}, pkg.build.directories, { output: process.env.MNT + '/out' }), toolsets: Object.assign({}, pkg.build.toolsets, { nsis: '1.2.1' }) });
for (const id of process.env.LOS.split('\n').filter(Boolean)) cfg.extraResources[0].filter.push('!steden/' + id + '/**');
fs.writeFileSync(process.env.MNT + '/local-config.json', JSON.stringify(cfg, null, 2));
NODE
TMPDIR="$MNT/tmp" ELECTRON_BUILDER_CACHE="$MNT/cache" CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --win --x64 --publish never --config "$MNT/local-config.json"
ls -la "$MNT/out"
mkdir -p "$SCRIPT_DIR/release"; rm -f "$SCRIPT_DIR/release/"*win* "$SCRIPT_DIR/release/latest.yml" "$SCRIPT_DIR/release/"*.exe*
cp -f "$MNT/out/"*.exe "$MNT/out/"*.exe.blockmap "$MNT/out/latest.yml" "$SCRIPT_DIR/release/"
echo "=== Klaar ==="
