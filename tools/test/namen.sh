#!/bin/sh
# zoekt namen die in een speelbestand gebruikt worden maar nergens bestaan (vergeten invoer, tikfout)
cd "$(dirname "$0")/../../game" || exit 1
command -v tsc >/dev/null || { echo "tsc ontbreekt: npm install -g typescript"; exit 1; }  # zonder tsc zou alles ongemerkt goed lijken
uit=$(tsc --noEmit --allowJs --checkJs --target esnext --module esnext --moduleResolution bundler --lib esnext,dom,dom.iterable,webworker --skipLibCheck --noResolve main.js spel.js $(find engine spellen steden -name "*.js") 2>/dev/null | grep -E "error TS(2304|2552|18004)")
if [ -n "$uit" ]; then echo "$uit"; exit 1; fi; echo "namen kloppen"
