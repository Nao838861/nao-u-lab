. ./env.sh; export BASE=j1; until grep -q 全部済み ../out/q66.log; do sleep 1; done
for i in 0,1,2 3,4 5; do TAG=_kiru bash run2.sh ../out/kiru_JP_${i%%,*}.txt node ab.mjs v/JP ultra $i 1 1; done; echo 全部済み
