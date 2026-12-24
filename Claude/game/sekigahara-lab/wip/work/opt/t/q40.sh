. ./env.sh; export BASE=i1; for s in f d; do for r in "n 0" "t75 .75" "t67 .6667"; do set -- $r; bash run2.sh ../out/tg_${s}_$1.txt node taau4.mjs v/T7 $1 $2 $s 180; done; done; echo 全部済み
