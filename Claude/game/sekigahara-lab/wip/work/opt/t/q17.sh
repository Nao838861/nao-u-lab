export BASE=g1; r() { bash run2.sh "$@"; }
until grep -aq 終了 ../out/u1.txt 2>/dev/null; do sleep 1; done
r ../out/g_g1_5.txt node ab.mjs g1 ultra 5 1 10
r ../out/g_vg15_20.txt node ab.mjs v/g15 ultra 2,0 1 10
r ../out/g_vg15_5.txt node ab.mjs v/g15 ultra 5 1 10
r ../out/g_vg16_20.txt node ab.mjs v/g16 ultra 2,0 1 10
r ../out/g_vg16_43.txt node ab.mjs v/g16 ultra 4,3 1 10
r ../out/g_vg16_5.txt node ab.mjs v/g16 ultra 5 1 10
for v in g1 v/g15 v/g16; do r ../out/g_${v//\//}_1.txt node ab.mjs $v ultra 1 1 10; done
