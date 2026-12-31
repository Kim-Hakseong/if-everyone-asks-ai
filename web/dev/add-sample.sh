#!/bin/bash
# 저장소에 올릴 견본: 나라 전체 불빛과 강남구. 이름·출처(server-data)와 나머지 구는 올리지 않는다
cd "$(dirname "$0")/.."; G=seoul-gangnam
git add -f public/d/{districts,trade,full,views,summary,facts}.json public/d/{points,demand,find}/$G.bin public/d/{demand,names,results}/$G.json public/g/{land.json,land.bin,coast.bin} public/g/mid_*.bin public/g/w/$G.bin public/still/{home,home-m,$G,$G-m}.webp public/og/{home,trade,method,$G}.jpg public/og/t
for t in 59_122 59_123 59_124 60_122 60_123 60_124 61_122 61_123; do git add -f public/g/s/$t.bin; done; for t in 14_30 14_31 15_30 15_31; do [ -f public/g/b/$t.bin ] && git add -f public/g/b/$t.bin; done; true
