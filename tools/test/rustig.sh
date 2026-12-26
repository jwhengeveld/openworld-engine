#!/bin/bash
# [N=2] rustig.sh <opdracht...>: houdt N testbrowsers dicht (geheugen vrij) zolang de opdracht loopt
rust() { curl -s --noproxy "*" "localhost:8200/rust?$1"; }; N=${N:-1}; trap "rust 0 >/dev/null" EXIT
for i in $(seq 1 600); do rust $N | grep -q '"wacht":false' && break; sleep 1; done
date +%T; "$@"; r=$?; date +%T; exit $r
