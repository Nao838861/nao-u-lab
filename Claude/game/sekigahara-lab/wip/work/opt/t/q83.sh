. ./env.sh; export BASE=l1; until grep -q 全部済み ../out/q81.log; do sleep 1; done
for i in 0,1,2 3,4 5; do for v in l1 v/L42 v/LA; do TAG=_kl bash run2.sh ../out/kl_${v##*/}_${i%%,*}.txt node ab.mjs $v ultra $i 1 1; done; done; echo 全部済み
