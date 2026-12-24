cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face; . ./env.sh
bash ../kai/gpu.sh node kao.mjs n30 gh_63_n30 g_j1a.json > fit/x/gh_63_n30a.log 2>&1; echo "本編 $? 異常 $(tr '\0' ' ' < fit/x/gh_63_n30a.log | grep -a -c 'PAGEERR\|CONSOLE\|Error')"
bash kai1.sh 17_honpen_iro ieyasu ishida fukushima > fit/x/kai17.log 2>&1; ls kiroku/*/17_*narabi.jpg
python matome3.py ieyasu ishida fukushima 2>&1 | grep 17_ | cut -c1-60
for k in 0 1 2 3; do bash ../kai/gpu.sh node hlab.mjs n22 show fit/kaku_$k.jpg fit/x/kaku_$k.json 6 420 470 > fit/x/kaku_$k.log 2>&1; echo "叫び $k $?"; done
for n in n31 n30; do bash ../kai/gpu.sh node prof3.mjs $n > fit/x/pf3_$n.txt 2>&1; echo $?; head -1 fit/x/pf3_$n.txt; done
