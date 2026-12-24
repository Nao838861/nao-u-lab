. ./env.sh; export BASE=i1; for s in b d ac; do for m in "n 0" "t75 .75" "t67 .6667"; do set -- $m; bash run2.sh ../out/ta_${s}_$1.txt node taau.mjs v/T6 $1 $2 $s; done; done
