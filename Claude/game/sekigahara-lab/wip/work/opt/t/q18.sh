export BASE=g1; r() { bash run2.sh "$@"; }
until grep -aq 終了 ../out/g_vg16_43.txt; do sleep 1; done
TAG=_L5 r ../out/u2.txt node uchi.mjs v/L5 1 2
r ../out/g_vL5_1.txt node ab.mjs v/L5 ultra 1 1 10
r ../out/g_vL5_20.txt node ab.mjs v/L5 ultra 2,0 1 10
r ../out/g_vL5_43.txt node ab.mjs v/L5 ultra 4,3 1 10
