#!/bin/bash
# 새 답을 읽은 뒤(data/scripts/chain.sh, sim/refresh.sh 다음)에: 구마다의 결과, 요약, 내려받기 표를 다시 만든다(4코어, 약 20분).
#   dev/rebuild.sh            결과와 요약
#   dev/rebuild.sh pictures   그 뒤에 첫 그림과 공유 그림까지(진짜 Chrome과 GPU가 있어야 한다)
cd "$(dirname "$0")/.." || exit 1
pids=(); for i in 0 1 2 3; do node dev/results.mjs $i/4 > /dev/null & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || { echo "results FAILED"; exit 1; }; done
# 점 파일의 'AI가 부름' 표시는 만들 때마다 지운다(GenRank 조건: 이름 목록이 되면 안 된다)
node dev/strip-named.mjs || { echo "strip FAILED"; exit 1; }
node dev/results.mjs views && node dev/summary.mjs || { echo "summary FAILED"; exit 1; }
# 첫 막(AI의 눈): 파이썬에 numpy, shapely 2.1 이상이 있어야 한다
"${PY:-.raw/venv/bin/python}" dev/eyes.py || { echo "eyes FAILED"; exit 1; }
if [ "$1" = pictures ]; then node dev/stills.mjs && node dev/eyes-stills.mjs || { echo "stills FAILED"; exit 1; }; fi
echo rebuilt
