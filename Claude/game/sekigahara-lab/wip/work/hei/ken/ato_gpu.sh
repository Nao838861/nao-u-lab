# 4章の撮影が終わったら続ける（同時に3本まで）
export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp; export TMP=$TEMP TMPDIR=$TEMP PYTHONUTF8=1; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; V=../rekishi/v; G="bash ../kai/gpu.sh"
$G node ken/chizu.mjs > log/chizu.txt 2>&1 &
$G node ken/maku.mjs $V/a6bfb7bcf9/sekigahara-lab kuz/M5a ishida 10.5 > log/maku_a.txt 2>&1 &
$G node ken/maku.mjs $V/1fc4bcd790/sekigahara-lab kuz/M5b ishida 10.5 > log/maku_b.txt 2>&1 & wait
$G node ag/shiken.mjs mae pan 900 69 > log/ag1.txt 2>&1 &
$G node ag/shiken.mjs ato pan 900 69 > log/ag2.txt 2>&1 &
$G node ag/shiken.mjs ato pan 900 69 > log/ag3.txt 2>&1 & wait
$G node ag/shiken.mjs mae fix 2600 69 > log/ag4.txt 2>&1 &
$G node ag/shiken.mjs ato fix 2600 69 > log/ag5.txt 2>&1 &
$G node ag/shiken.mjs mae fix 900 69 > log/ag6.txt 2>&1 & wait
$G node ag/shiken.mjs ato fix 900 69 > log/ag7.txt 2>&1 &
$G node ag/shiken.mjs mae pan 350 7 > log/ag8.txt 2>&1 &
$G node ag/shiken.mjs ato pan 350 7 > log/ag9.txt 2>&1 & wait; echo 完
