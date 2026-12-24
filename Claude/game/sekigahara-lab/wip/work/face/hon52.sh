cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh
for q in a b; do bash ../kai/gpu.sh node lab.mjs n22 fit/yu_$q.jpg fit/yl_$q.json 5 380 420 > fit/x/yu_$q.log 2>&1; echo "全員の叫び $q $? 異常 $(grep -c 'PAGEERR' fit/x/yu_$q.log)"; done
bash ../kai/gpu.sh node lab.mjs n22 fit/sk8_52.jpg fit/sk8.json 4 480 540 > fit/x/sk8_52.log 2>&1; echo "8姿勢 $?"
bash ../kai/gpu.sh node kao.mjs n25 gh_53_sakebi g_h3.json > fit/x/gh_53s.log 2>&1; echo "本編 叫び $?"
bash ../kai/gpu.sh node kao.mjs n24 gh_53_ato g_h1.json > fit/x/gh_53.log 2>&1; echo "本編 後 $? 異常 $(grep -c 'PAGEERR\|CONSOLE\|Error' fit/x/gh_53.log)"; grep "時間\|読込" fit/x/gh_53.log
bash ../kai/gpu.sh node kao.mjs n26 gh_53_mae g_h1.json > fit/x/gh_53m.log 2>&1; echo "本編 前 $?"; grep "時間\|読込" fit/x/gh_53m.log
for n in n26 n24 n26 n24; do bash ../kai/gpu.sh node prof3.mjs $n > fit/x/pf.txt 2>&1; echo "$n $(head -c 420 fit/x/pf.txt | tr '\n' ' ')"; done; echo 完
