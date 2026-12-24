. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q60.log; do sleep 1; done
for r in "n 0 v/T7" "v2 .75 v/T7" "v3 .75 v/T9"; do set -- $r; bash run2.sh ../out/tj_d_$1.txt node taau4.mjs $3 $1 $2 d 96; done
for r in "n 0 v/T7" "v2 .75 v/T7" "v3 .75 v/T9"; do set -- $r; bash run2.sh ../out/tj_ac_$1.txt node taau4.mjs $3 $1 $2 ac; done; echo 全部済み
