# ken.sh <出力名> <写し> id:mode… 　肖像を左に置いて比べる
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hada; o=$1; w=$2; shift 2; python hr.py hikari/$o.json "$@"; bash ../kai/gpu.sh node hlab.mjs $w show hikari/$o.jpg hikari/$o.json $# 960 1116; python - $o "$@" <<'P'
import sys
from PIL import Image
a=Image.open(f'hikari/{sys.argv[1]}.jpg');p=Image.open(f'../face/pc/{sys.argv[2].split(":")[0]}.jpg').resize((960,1116),Image.LANCZOS);b=Image.new('RGB',(a.width+960,1116));b.paste(p,(0,0));b.paste(a,(960,0));b.save(f'hikari/{sys.argv[1]}_k.jpg',quality=92)
P
