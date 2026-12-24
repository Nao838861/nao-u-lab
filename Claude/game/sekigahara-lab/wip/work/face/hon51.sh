cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh
g(){ bash ../kai/gpu.sh node kao.mjs $1 gh_$2 $3 > fit/x/gh_$2.log 2>&1; echo "$2 終了 $? 異常 $(grep -c 'PAGEERR\|CONSOLE\|Error' fit/x/gh_$2.log)"; grep "時間\|読込" fit/x/gh_$2.log | cut -c1-300; }
until [ -s fit/chii_51_kakutei.jpg ]; do sleep 3; done
g n25 51_aoi g_h2.json
node --check n2/site/js/kao.js && for n in n24 n25; do cp n2/site/js/kao.js $n/site/js/kao.js; done; python gen_p211.py
g n25 51_sakebi g_h2.json
g n26 51_mae g_h1.json
g n24 51_ato g_h1.json
for n in n26 n24 n26 n24; do bash ../kai/gpu.sh node prof2.mjs $n > fit/x/prof_$n_$RANDOM.txt 2>&1; ls -t fit/x/prof_*.txt | head -1 | xargs head -c 330; echo " <- $n"; done
date +%T; echo 完
