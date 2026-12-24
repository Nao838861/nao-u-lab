. ./env.sh; export BASE=j1; until grep -q 全部済み ../out/q55.log; do sleep 2; done; for v in j1 v/J40; do TAG=_kiru bash run2.sh ../out/kiru_${v##*/}_5.txt node ab.mjs $v ultra 5 1 1; done; echo 全部済み
