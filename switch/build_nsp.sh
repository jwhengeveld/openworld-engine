#!/usr/bin/env bash
# Bouwt een installeerbare Nintendo Switch .nsp (thuisscherm-tegel) uit deze NSP-kit
# Gebruik: ./build_nsp.sh /pad/naar/prod.keys
set -euo pipefail

KEYS="${1:-$HOME/.switch/prod.keys}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

if [ ! -f "$KEYS" ]; then
  echo "FOUT: prod.keys niet gevonden op: $KEYS"
  echo "Gebruik: ./build_nsp.sh /pad/naar/jouw/prod.keys"
  echo "(Dump je eigen sleutels van je eigen Switch met Lockpick_RCM.)"
  exit 1
fi

if ! command -v hacbrewpack >/dev/null 2>&1; then
  echo "FOUT: hacbrewpack niet geïnstalleerd."
  echo "Download hacbrewpack van https://github.com/The-4n/hacBrewPack/releases"
  exit 1
fi

mkdir -p "$SCRIPT_DIR/out_nsp" "$SCRIPT_DIR/tmp_nsp"
hacbrewpack \
  -k "$KEYS" \
  --titleid 01004e4757000000 \
  --titlename "Nieuwegein 3D" \
  --titlepublisher "Jan Willem Hengeveld" \
  --exefsdir "$SCRIPT_DIR/nsp_staging/exefs" \
  --romfsdir "$SCRIPT_DIR/nsp_staging/romfs" \
  --controldir "$SCRIPT_DIR/nsp_staging/control" \
  --tempdir "$SCRIPT_DIR/tmp_nsp" \
  --nspdir "$SCRIPT_DIR/out_nsp"

rm -rf "$SCRIPT_DIR/tmp_nsp"
echo "KLAAR! Installeer de .nsp uit $SCRIPT_DIR/out_nsp/ met DBI, Awoo of Goldleaf."
