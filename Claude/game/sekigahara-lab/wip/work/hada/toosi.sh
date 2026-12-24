# 頭の形が変わった時の通し（左近）： bash toosi.sh > hikari/toosi.log
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; . ../face/env.sh; g(){ for k in 1 2 3; do bash ../kai/gpu.sh "$@" && return; done; echo "失敗 $*"; }
bash hmall.sh sakon; bash atn.sh; python me_dai.py; md5sum w_n/site/js/kao.js
b(){ python base.py 作る; g node hlab2.mjs w_n show hikari/base.jpg hikari/base.json 12 480 558; python base.py 読む; python kaku.py; }
b; python hk.py sakon; python hj.py > hikari/hj.log; bash atn.sh
b; python hr.py hikari/u1.json sakon:0; g node hlab2.mjs w_n show hikari/u1.jpg hikari/u1.json 1 960 1116; python iro.py hikari/u1.jpg:0; python hj.py > hikari/hj.log; bash atn.sh
python hr.py hikari/u2.json sakon:0 sakon:3; g node hlab2.mjs w_n show hikari/u2.jpg hikari/u2.json 2 960 1116; python -c "
from toku import *
show(f('hikari/u2.jpg')[ok],'仕上がり')"; python hten.py hikari/u2.jpg:0 | head -1; python hstd.py sakon hikari/u2.jpg; echo 終
