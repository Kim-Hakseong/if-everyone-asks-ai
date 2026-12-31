#!/bin/bash
# 두 갈래로 나눠 모든 구의 그림을 찍는다. 인자: 아직 없는 구만(missing)
cd "$(dirname "$0")/.."; L=$(node -e 'const fs=require("fs"),D=JSON.parse(fs.readFileSync("public/d/districts.json")).districts.filter(d=>d.measured).map(d=>d.id);console.log(["home",...D].filter(i=>process.argv[1]!=="missing"||!fs.existsSync(`public/og/${i}.jpg`)).join(" "))' "$1")
a=($L); n=$(( (${#a[@]}+1)/2 )); node dev/stills.mjs "${a[@]:0:$n}" & [ ${#a[@]} -gt $n ] && node dev/stills.mjs "${a[@]:$n}" & wait; echo done
