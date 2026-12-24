# 目の前後の強さを変えて描く： bash me6.sh "眼球,まぶた,幅 …"
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; python hr.py hikari/m6.json sakon:0; for v in $1; do PG="hikari_me.html#$v" bash ../kai/gpu.sh node hlab2.mjs w_n show hikari/m6_$v.jpg hikari/m6.json 1 960 1116; done
