export BASE=g1; until [ ! -d lock ]; do sleep 1; done
for v in g1 v/g15 v/g16; do for s in 4,3,1 2,0 5; do bash run2.sh ../out/g_${v//\//}_${s//,/}.txt node ab.mjs $v ultra $s 1 10; done; done
for v in g15 g16; do TAG=_$v bash run2.sh ../out/c_m5$v.txt node cmp.mjs v/$v 5 move base; done
