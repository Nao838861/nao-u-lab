until grep -aq 終了 ../out/m3.txt; do sleep 2; done
for v in u_221 base5; do bash run1.sh ../out/k_$v.txt node ab.mjs $v ultra 2,0,5,3,1,4 1 14; done
