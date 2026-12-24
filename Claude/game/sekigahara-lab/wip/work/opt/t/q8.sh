bash run1.sh ../out/ps4k.txt node pass.mjs f3; W=1920 H=1080 bash run1.sh ../out/ps1k.txt node pass.mjs f3
bash run1.sh ../out/c_s2.txt node cmp.mjs v/A9 2 still
bash run1.sh ../out/he.txt node hero.mjs v/A9 5,2,3
for v in v/A5 v/A6; do bash run1.sh ../out/p3_${v//\//}.txt node ab.mjs $v ultra 2,0,5 1 8; done
for v in f3 v/A5 v/A6; do bash run1.sh ../out/p4_${v//\//}.txt node ab.mjs $v ultra 4,3,1 1 8; done
