cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; cp ../face/n2/site/js/kao.js w_l/site/js/kao.js; mkdir -p hikari/hi
for i in $1; do python hm.py $i hikari/m_$i.json; python hm.py $i hikari/mh_$i.json hi; bash ../kai/gpu.sh node hlab.mjs w_l meas hikari hikari/m_$i.json 480 558; bash ../kai/gpu.sh node hlab.mjs w_l meas hikari/hi hikari/mh_$i.json 960 1116; done
