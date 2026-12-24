# まとめて： bash hcb.sh "id id id id"（一度に 5 人まで）
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; export PYTHONUTF8=1; T=b$(echo $1 | cut -d' ' -f1); for i in $1; do python hc.py 準備 $i; done
python - $T $1 <<'P'
import json,sys
json.dump(sum((json.load(open(f'hikari/c_{i}.json')) for i in sys.argv[2:]),[]),open(f'hikari/{sys.argv[1]}.json','w'))
P
bash ../kai/gpu.sh node hlab.mjs w_n show hikari/$T.jpg hikari/$T.json 4 480 558
python - $T $1 <<'P'
import sys
from PIL import Image
a=Image.open(f'hikari/{sys.argv[1]}.jpg')
for n,i in enumerate(sys.argv[2:]): a.crop((0,n*558,1920,n*558+558)).save(f'hikari/c_{i}.jpg',quality=96)
P
for i in $1; do python hc.py 解く $i; done
