until grep -aq 終了 ../out/e_baseb.txt; do sleep 2; done
bash run1.sh ../out/c_s2.txt node cmp.mjs v/s8 2 still
bash run1.sh ../out/k1.txt bash -c "cd ../g_6 && node tests/skip.mjs skip 0-3"
for v in f3 v/s5 v/s6; do bash run1.sh ../out/p1_${v//\//}.txt node ab.mjs $v ultra 2,0,5 1 8; done
bash run1.sh ../out/k2.txt bash -c "cd ../g_6 && node tests/skip.mjs skip 4-6"
for v in f3 v/s5 v/s6; do bash run1.sh ../out/p2_${v//\//}.txt node ab.mjs $v ultra 4,3,1 1 8; done
bash run1.sh ../out/k3.txt bash -c "cd ../g_6 && node tests/skip.mjs long"
bash run1.sh ../out/c_m2.txt node cmp.mjs v/s8 2 move base,vol,vt75
bash run1.sh ../out/c_s5.txt node cmp.mjs v/s8 5 still base,vol,vt75
