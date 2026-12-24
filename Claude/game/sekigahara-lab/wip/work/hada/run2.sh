# run2.sh 写し 出力 表 [q] [w] [h]
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; mkdir -p $2; bash ../kai/gpu.sh node toru.mjs $PWD/$1 $2 $3 ${4:-ultra} ${5:-900} ${6:-1000} > $2.log 2>&1; echo 終 $? >> $2.log; date >> $2.log
