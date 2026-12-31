#!/bin/bash
# dev/sheet.sh out.jpg cols width a.jpg b.jpg ...   여러 그림을 한 장으로
o=$1; c=$2; w=$3; shift 3; n=$#; i=(); for f in "$@"; do i+=(-i "$f"); done
f=""; l=""; for ((k=0;k<n;k++)); do f+="[$k:v]scale=$w:-2[s$k];"; l+="[s$k]"; done
lay=""; r=$(( (n+c-1)/c )); for ((k=0;k<n;k++)); do x=$((k%c)); y=$((k/c)); X=0; for ((q=0;q<x;q++)); do X="$X+w0"; done; Y=0; for ((q=0;q<y;q++)); do Y="$Y+h0"; done; lay+="$X"_"$Y|"; done
ffmpeg -v error -y "${i[@]}" -filter_complex "$f$l""xstack=inputs=$n:layout=${lay%|}:fill=black" -frames:v 1 -q:v 3 "$o"
