. ./env.sh; export BASE=j1; until grep -q 全部済み ../out/q52.log; do sleep 2; done
for s in 0,1,2 3,4,5; do for v in j1 v/J40; do TAG=_kiru bash run2.sh ../out/kiru_${v##*/}_${s%%,*}.txt node ab.mjs $v ultra $s 1 1; done; done; echo 全部済み
