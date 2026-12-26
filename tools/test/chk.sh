#!/bin/bash
# chk.sh [werkkopie] : alle speelbestanden als module nakijken
M=/home/user/Nieuwegein; [ -n "$1" ] && [ "$1" != hoofd ] && M=/home/user/ng/$1; D=$(mktemp -d); for f in $M/game/js/*.js; do b=$(basename $f .js); cp $f $D/$b.mjs; node --check $D/$b.mjs 2>&1 | grep -v "^    at\|^Node" | head -6; done; rm -r $D; echo nagekeken
