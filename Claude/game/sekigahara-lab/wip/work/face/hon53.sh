cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh
for n in n24 n25; do cp n2/site/js/kao.js $n/site/js/kao.js; done; python gen_p211.py; cmp p211_files/kao.js n2/site/js/kao.js && echo p211同一
for n in n26 n24 n26 n24; do bash ../kai/gpu.sh node prof2.mjs $n > fit/x/pf_$n.txt 2>&1; echo "$n $(head -c 900 fit/x/pf_$n.txt | head -1)"; done
bash ../kai/gpu.sh node kao.mjs n24 gh_54_ato g_h1.json > fit/x/gh_54.log 2>&1; echo "本編 $? 異常 $(grep -c 'PAGEERR\|CONSOLE\|Error' fit/x/gh_54.log)"; grep "時間" fit/x/gh_54.log
bash ../kai/gpu.sh node kao.mjs n26 gh_54_mae g_h1.json > fit/x/gh_54m.log 2>&1; grep "時間" fit/x/gh_54m.log; echo 完
