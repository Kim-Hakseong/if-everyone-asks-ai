#!/bin/sh
# everything after a harvest: match, join quality, export, the engine's refresh.   chain.sh <week>
cd "$(dirname "$0")/.." || exit 1
W=$1; rm -f tmp/all.done; scripts/run_all.sh "$W" > tmp/run_all.log 2>&1; .venv/bin/python scripts/join_stats.py "$W" > tmp/join.txt; .venv/bin/python scripts/export.py "$W" > tmp/export.log 2>&1 || echo EXPORT FAILED >> tmp/all.done
echo DONE >> tmp/all.done
