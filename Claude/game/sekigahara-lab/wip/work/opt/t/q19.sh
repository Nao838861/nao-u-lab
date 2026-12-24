export BASE=g1; r() { bash run2.sh "$@"; }
until grep -aq 終了 ../out/g_vL5_43.txt 2>/dev/null; do sleep 1; done
TAG=_T r ../out/c_tn.txt node cmp.mjs v/T5 4 still base,t75,t67
TAG=_Tb r ../out/c_tb.txt node cmp.mjs v/T5 4 move base
TAG=_Tt r ../out/c_tt.txt node cmp.mjs v/T5 4 move t75
TAG=_g15 r ../out/c_p15.txt node cmp.mjs v/g15 5 move base
TAG=_g16 r ../out/c_p16.txt node cmp.mjs v/g16 5 move base
r ../out/tgT.txt node tog.mjs v/T5 taau75,taau67 2 ultra 2 8 0
