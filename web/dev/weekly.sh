#!/bin/bash
# 새 측정 주가 끝났는지 알아채고, 끝났으면 읽어서 다시 만듭니다. 매일 아침 돌려도 됩니다(받은 답은 다시 묻지 않습니다).
#   dev/weekly.sh [이미 올린 주 YYYY-MM-DD]     주를 주지 않으면 cache/built.week, 그것도 없으면 public/d/districts.json의 주
# 끝 상태: 0 = 새 주를 다시 만들고 시험을 통과함(cache/built.week에 적음), 3 = 아직 할 일 없음, 1 = 실패.
# 올리는 것은 여기서 하지 않습니다. 새로 만든 때만 올리려면:  dev/weekly.sh && npm run deploy
# 필요한 것: 자기 GenRank 키(~/.genrank_key), data/.venv(README), 처음 한 번의 만들기(data/scripts/build_*.py, load_*.py와 README의 ‘실행’).
# 하루 한도를 넘지 않게 읽으므로 한 주를 읽는 데 여러 날이 걸립니다. 지금 읽는 양(구마다 업종마다)은 1월 20일부터의 한도로는 다 못 읽습니다.
cd "$(dirname "$0")/../.." || exit 1
ROOT=$PWD
PY=${PY:-$ROOT/data/.venv/bin/python}
STATE=$ROOT/cache/built.week
say() { echo "$(date '+%F %T') $*"; }
fail() { say "STOP: $*"; exit 1; }
wait_() { say "$*"; exit 3; }
mkdir -p "$ROOT/cache" "$ROOT/data/tmp" "$ROOT/sim/seoul/x"
if command -v flock > /dev/null; then exec 9> "$ROOT/cache/weekly.lock"; flock -n 9 || wait_ "이미 도는 중"; fi
# 만들다 멈춰도 다음에 다시 하도록, 손대기 전의 주를 먼저 적어 둔다
[ -f "$STATE" ] || node -p 'JSON.parse(require("fs").readFileSync("web/public/d/districts.json")).week' > "$STATE" || fail "지금 주를 알 수 없음"
PUB=${1:-$(cat "$STATE")}

# 1. 알아채기
W=$("$PY" data/scripts/newweek.py) || fail "새 주를 물어보지 못함"
[[ "$W" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || wait_ "끝난 주가 아직 없음"
[[ "$W" > "$PUB" ]] || wait_ "지금 주 그대로 ($PUB)"

# 2. 읽기: 하루 몫에서 멈춘다
out=$("$PY" data/scripts/harvest.py "$W") || fail "읽기 실패 ($W)"
echo "$out" | tail -3
left=$(echo "$out" | grep -oE 'left to do [0-9]+' | tail -1 | grep -oE '[0-9]+$')
[ -n "$left" ] || fail "읽기 결과를 알 수 없음"
errors=$(echo "$out" | grep -oE 'errors [0-9]+' | tail -1 | grep -oE '[0-9]+$')
[ "${errors:-0}" -le 30 ] || fail "$W: 읽지 못한 답 $errors개"
# 몇 쌍은 끝까지 답이 없을 수 있다. 화면은 그 자리에 "아직 읽지 않음"이라고 적는다
[ "$left" -le 30 ] || wait_ "$W: $left 남음, 내일 이어서"

# 3. 다시 만들고 시험하기
data/scripts/chain.sh "$W"; grep -q FAILED data/tmp/all.done && fail "자료 만들기 실패 ($W)"
sim/refresh.sh "$W" > data/tmp/refresh.log 2>&1 || fail "full.json 실패 ($W): data/tmp/refresh.log"
web/dev/rebuild.sh pictures > data/tmp/rebuild.log 2>&1 || fail "다시 셈하기 실패 ($W): data/tmp/rebuild.log"
(cd web && node --test test/*.test.mjs) > data/tmp/test.log 2>&1 || fail "시험 실패 ($W): data/tmp/test.log. 화면의 문장이 새 자료와 맞지 않을 수 있음"

echo "$W" > "$STATE"
say "ready $W"
