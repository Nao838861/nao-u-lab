. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q71.log; do sleep 1; done
O=../out; for v in i1 v/P6shadow v/P6body; do d=$O/ab_${v//\//_}_lq; for s in 1 3; do [ -s $d/$s.rgb ] || TAG=_lq bash run2.sh $O/lq_${v##*/}_$s.txt node ab.mjs $v ultra $s 1 1; done; done; echo 全部済み
