#!/bin/sh
# match in 4 processes, then nothing else
cd "$(dirname "$0")/.." || exit 1
W=$1; ls ../cache/w$W | grep -E "${2:-.}" | split -n r/4 - tmp/part_
for p in tmp/part_a?; do .venv/bin/python scripts/match.py "$W" $(cat $p) > $p.log 2>&1 & done; wait
grep -h ALL tmp/part_a?.log
