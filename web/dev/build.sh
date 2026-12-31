#!/bin/bash
# 그림 자료 전체를 다시 만든다(약 10분, 4코어). 먼저 dev/osm.py, dev/coast.py, dev/street.py prep 이 한 번 돌아 있어야 한다.
cd "$(dirname "$0")"; P=../.raw/venv/bin/python
$P street.py shops && $P lights.py && $P land.py && $P graph.py && node results.mjs views && $P street.py tiles
for i in 0 1 2 3; do node results.mjs $i/4 & done; wait; node summary.mjs; node strip-named.mjs || exit 1; echo done
