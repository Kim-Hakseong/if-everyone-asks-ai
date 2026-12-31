#!/bin/sh
# after a new GenRank week is in cache/ and data/ has rebuilt its files: recount and rewrite web/public/d/full.json. usage: sim/refresh.sh [YYYY-MM-DD]
set -e
cd "$(dirname "$0")"
../data/.venv/bin/python seoul/all67.py $1 > seoul/x/all67.txt
../data/.venv/bin/python -I seoul/names.py ${1:+../cache/w$1} > seoul/x/names.txt
../data/.venv/bin/python -I seoul/cited.py ${1:+../cache/w$1}
node src/make-full.mjs
