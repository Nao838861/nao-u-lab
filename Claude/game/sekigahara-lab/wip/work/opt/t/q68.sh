. ./env.sh; until grep -q 終了 ../out/lb_3.txt; do sleep 1; done; echo 全部済み >> ../out/q63.log
export BASE=i1; until grep -q 全部済み ../out/q67.log; do sleep 1; done
for v in i1 v/P6shadow v/P6body; do TAG=_lq bash run2.sh ../out/lq_${v##*/}.txt node ab.mjs $v ultra 2,1,3 1 1; done; echo 全部済み
