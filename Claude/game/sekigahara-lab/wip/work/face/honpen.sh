for q in "n21 mae" "n18 ato" "n20 sakebi"; do set -- $q; bash ../kai/gpu.sh node kao.mjs $1 gh_$2 g_h1.json > fit/x/gh_$2.log 2>&1; echo "$2 終了 $? 異常 $(grep -c 'PAGEERR\|CONSOLE\|Error' fit/x/gh_$2.log)"; grep "時間\|読込" fit/x/gh_$2.log; done
for q in a b; do bash ../kai/gpu.sh node lab.mjs n18 fit/ys_$q.jpg fit/yl_$q.json 5 380 420 > fit/x/ys_$q.log 2>&1; echo "叫び $q $?"; done
bash ../kai/gpu.sh node prof2.mjs n21 > fit/x/prof21.txt 2>&1; bash ../kai/gpu.sh node prof2.mjs n18 > fit/x/prof18.txt 2>&1; head -c 640 fit/x/prof21.txt; echo; head -c 640 fit/x/prof18.txt
