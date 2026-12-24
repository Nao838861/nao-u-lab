. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q91.log; do sleep 1; done
for v in v/R0 v/R1; do TAG=_rt bash run2.sh ../out/rt_$(echo $v | tr -dc 'A-Z0-9').txt node ab.mjs $v ultra 3,2 1 1; done; echo 全部済み
