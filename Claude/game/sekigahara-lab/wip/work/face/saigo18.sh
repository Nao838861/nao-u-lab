cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh
python matome3.py ieyasu ishida fukushima kobayakawa 2>&1 | grep "01_me \|17_\|18_\|12_saigo" | cut -c1-60
for q in a b; do bash ../kai/gpu.sh node kao.mjs n30 gh_64_n30 g_j1$q.json > fit/x/gh_64_n30$q.log 2>&1; echo "本編 $q $? 異常 $(tr '\0' ' ' < fit/x/gh_64_n30$q.log | grep -a -c 'PAGEERR\|CONSOLE\|Error')"; done
bash ../kai/gpu.sh node prof3.mjs n30 > fit/x/pf3_n30.txt 2>&1; echo $?; head -1 fit/x/pf3_n30.txt
