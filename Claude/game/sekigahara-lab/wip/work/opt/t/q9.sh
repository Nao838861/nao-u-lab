until grep -aq 終了 ../out/he.txt; do sleep 2; done
bash run1.sh ../out/c_s4.txt node cmp.mjs v/A9 4 still base,vol,t75,vt75,vt67,base2
bash run1.sh ../out/c_m4.txt node cmp.mjs v/A9 4 move base,vol,vt75
