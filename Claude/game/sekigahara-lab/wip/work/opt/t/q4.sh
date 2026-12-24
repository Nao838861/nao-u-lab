until [ -e ../out/_cu_no221.mjs ] && grep -q three_t ../u_all/site/index.html; do sleep 2; done; sleep 5
for v in base5 u_221; do bash run1.sh ../out/a1_$v.txt node ab.mjs $v ultra 2,3,5 1 12; done
TAG=_no221 bash run1.sh ../out/a1_no221.txt node ab.mjs u_no221 ultra 2 1 8
