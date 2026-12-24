export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp; export TMP=$TEMP TMPDIR=$TEMP PYTHONUTF8=1; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; V=../rekishi/v; G="bash ../kai/gpu.sh"
AT='[-2870,-70,24]' $G node ken/maku.mjs $V/a6bfb7bcf9/sekigahara-lab kuz/M5c ishida 10.5 > log/maku_c.txt 2>&1 &
AT='[-2870,-70,24]' $G node ken/maku.mjs $V/1fc4bcd790/sekigahara-lab kuz/M5d ishida 10.5 > log/maku_d.txt 2>&1 &
$G node ag/shiken.mjs ato pan 900 69 750 > log/agA.txt 2>&1 & wait
$G node ag/shiken.mjs ato pan 900 69 750 > log/agB.txt 2>&1 &
$G node ag/shiken.mjs mae pan 900 69 750 > log/agC.txt 2>&1 &
$G node ken/ban.mjs $V/4d5def1899/sekigahara-lab kuz/B0 100 > log/ban0.txt 2>&1 & wait
$G node ken/ban.mjs ver/33da68dc0f/sekigahara-lab kuz/B1 100 > log/ban1.txt 2>&1 &
$G node ken/ban.mjs ver/9cf9053ab9/sekigahara-lab kuz/B2 100 > log/ban2.txt 2>&1 &
$G node ken/ban.mjs $V/947601b1d6/sekigahara-lab kuz/B3 100 > log/ban3.txt 2>&1 & wait
$G node ken/ban.mjs $V/1fc4bcd790/sekigahara-lab kuz/B4 100 > log/ban4.txt 2>&1 &
$G node ag/shiken.mjs mae pan 350 7 700 > log/agD.txt 2>&1 &
$G node ag/shiken.mjs ato pan 350 7 700 > log/agE.txt 2>&1 & wait
$G node ag/shiken.mjs mae fix 2600 69 450 > log/agF.txt 2>&1 &
$G node ag/shiken.mjs ato fix 2600 69 450 > log/agG.txt 2>&1 & wait; echo 完
