. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q94.log; do sleep 1; done
for v in R0 R1; do for k in 1 2; do [ -s ../out/ab_v_${v}_rt/2.rgb ] || TAG=_rt bash run2.sh ../out/rt_$v.txt node ab.mjs v/$v ultra 3,2 1 1; done; done; echo 全部済み
