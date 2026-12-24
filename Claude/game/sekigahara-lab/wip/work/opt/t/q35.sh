# 3秒の動画を、撮れた所から続きを撮って 180 コマまでそろえる
. ./env.sh; export BASE=i1; O=../out/taau
nf() { ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$1" 2>/dev/null | tr -d ',\r'; }
upto() { local m=0 f s n; for f in $O/$1_$2.mkv $O/$1_$2_2.mkv $O/$1_$2_f*.mkv; do [ -s "$f" ] || continue; case $f in *_2.mkv) s=80;; *_f*) s=${f##*_f}; s=$((10#${s%.mkv}));; *) s=0;; esac; n=$(nf "$f"); n=$((s + ${n:-0})); [ $n -gt $m ] && m=$n; done; echo $m; }
until [ ! -d lock ]; do sleep 1; done
for m in "n 0 v/T6" "t75 .75 v/T7" "t67 .6667 v/T7"; do set -- $m
  [ -s $O/a_$1.rgb ] && [ -s $O/c_$1.rgb ] || bash run2.sh ../out/tc_ac_$1.txt node taau.mjs $3 $1 $2 ac
  for s in e d; do for k in 1 2 3 4 5 6 7 8; do [ -s $O/${s}_$1.rgb ] || { bash run2.sh ../out/tc_${s}_$1_$k.txt node taau.mjs $3 $1 $2 $s; continue; }; u=$(upto $s $1); echo "$(date +%T) $s $1 $u"; [ $u -ge 180 ] && break; F=$((u > 1 ? u - 1 : 0)); bash run2.sh ../out/tc_${s}_$1_$k.txt node taau3.mjs $3 $1 $2 $s $F; done; done; done; echo 全部済み
