cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; export SEC=22
for w in w_d w_d; do echo "== $w" >> ms5.log; bash ../kai/gpu.sh node ms_p.mjs $PWD/$w $PWD/$w high >> ms5.log 2>&1; done; date >> ms5.log
