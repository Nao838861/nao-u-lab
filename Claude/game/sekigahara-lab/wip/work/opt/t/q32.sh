. ./env.sh; export BASE=i1; W=1920 H=1080 bash run2.sh ../out/si3.txt node sita.mjs i1 sita3.json
until grep -aq 終了 ../out/ta_ac_t67.txt 2>/dev/null; do sleep 1; done; for m in "n 0" "t75 .75" "t67 .6667"; do set -- $m; bash run2.sh ../out/tb_d_$1.txt node taau2.mjs v/T6 $1 $2 d 80; done
