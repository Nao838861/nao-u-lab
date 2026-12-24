# 90 コマに届くまで続きを撮る
. ./env.sh; export BASE=i1; O=../out/taau
nf() { ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$1" 2>/dev/null | tr -d ',\r'; }
upto() { local m=0 f s n; for f in $O/$1_$2.mkv $O/$1_$2_f*.mkv; do [ -s "$f" ] || continue; case $f in *_f[0-9]*.mkv) s=${f##*_f}; s=${s%.mkv};; *) s=0;; esac; n=$(nf "$f"); n=$((s + ${n:-0})); [ $n -gt $m ] && m=$n; done; echo $m; }
until grep -q 全部済み ../out/q36.log; do sleep 2; done
for k in 1 2 3 4 5 6; do for r in "n 0" "t75 .75" "t67 .6667"; do set -- $r; [ -s $O/a_$1.rgb ] && [ -s $O/c_$1.rgb ] || bash run2.sh ../out/te_ac_$1_$k.txt node taau4.mjs v/T7 $1 $2 ac
 for s in f d; do u=$(upto $s $1); echo "$(date +%T) $s $1 $u"; [ $u -ge 90 ] && continue; F=$((u > 1 ? u - 1 : 0)); bash run2.sh ../out/te_${s}_$1_$k.txt node taau4.mjs v/T7 $1 $2 $s 90 $F; done; done; done; echo 全部済み
