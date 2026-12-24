export TEMP=D:/AI/Nao_u_BOT/GPT/.tmp/claude-tmp; export TMP=$TEMP TMPDIR=$TEMP PYTHONUTF8=1; cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei; V=../rekishi/v; G="bash ../kai/gpu.sh"; export CAM='[-60,34,30,1,36]'
$G node ken/ban.mjs $V/4d5def1899/sekigahara-lab kuz/N0 $1 $2 -2497 -115 > log/ban0.txt 2>&1 &
$G node ken/ban.mjs $V/947601b1d6/sekigahara-lab kuz/N1 $1 $2 -2497 -115 > log/ban1.txt 2>&1 &
$G node ken/ban.mjs $V/1fc4bcd790/sekigahara-lab kuz/N2 $1 $2 -2497 -115 > log/ban2.txt 2>&1 & wait; cat log/ban[012].txt
