. ./env.sh; export BASE=i1; O=../out/taau
nf() { [ -s "$1" ] || { echo 0; return; }; ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$1" 2>/dev/null | tr -d ',\r'; }
until grep -q 全部済み ../out/q40.log; do sleep 2; done
for ix in 2 1 3 5; do nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader > ../out/tm_$ix.gpu; bash run2.sh ../out/tm_$ix.txt node tog.mjs v/T7 taau75,taau67 $ix ultra 5 10 0; done
for k in 1 2 3 4; do for s in f d; do for r in "n 0" "t75 .75" "t67 .6667"; do set -- $r; u=$(nf $O/${s}_$1.mkv); echo "$s $1 $u"; [ ${u:-0} -ge 90 ] || bash run2.sh ../out/th_${s}_$1_$k.txt node taau4.mjs v/T7 $1 $2 $s 180; done; done; done; echo 全部済み
