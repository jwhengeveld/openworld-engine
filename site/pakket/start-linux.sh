#!/bin/sh
# Start Nieuwegein: open dit bestand, of typ in een terminal: sh start-linux.sh
cd "$(dirname "$0")" || exit 1
if [ ! -f spel/index.html ]; then echo "De map spel staat er niet bij. Pak eerst het hele zipbestand uit. / Unpack the whole zip first."; exit 1; fi
if command -v perl >/dev/null 2>&1; then exec perl server/server.pl; fi
if command -v python3 >/dev/null 2>&1; then (sleep 1; open "http://127.0.0.1:8421/" 2>/dev/null || xdg-open "http://127.0.0.1:8421/" 2>/dev/null) & exec python3 -m http.server 8421 --bind 127.0.0.1 --directory spel; fi
echo "Voor het starten is Perl of Python 3 nodig. / You need Perl or Python 3 to start."; exit 1
