. ./env.sh; export BASE=l1
for s in 2,5 3,0; do bash run2.sh ../out/vn_${s%%,*}.txt node tog.mjs v/M1 voln $s ultra 4 5 0; done
for v in v/L42 v/M1; do for s in 5,2 3,0; do [ $v = v/L42 ] && [ $s = 5,2 ] && true; TAG=_vn bash run2.sh ../out/vnab_$(basename $v)_${s%%,*}.txt node ab.mjs $v ultra $s 1 1; done; done; echo 全部済み
