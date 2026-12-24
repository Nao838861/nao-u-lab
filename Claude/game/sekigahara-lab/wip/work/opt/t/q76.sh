. ./env.sh; export BASE=i1; until grep -q 全部済み ../out/q75.log; do sleep 1; done
for v in v/P6shadow v/P6body; do for s in 1 3; do TAG=_lq2 bash run2.sh ../out/lq2_${v##*/}_$s.txt node ab.mjs $v ultra $s 1 1; done; done; [ -s ../out/ab_i1_lq/3.rgb ] || TAG=_lq bash run2.sh ../out/lq_i1_3b.txt node ab.mjs i1 ultra 3 1 1; echo 全部済み
