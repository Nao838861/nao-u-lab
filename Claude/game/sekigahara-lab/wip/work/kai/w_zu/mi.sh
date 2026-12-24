# bash mi.sh <章> <秒,秒,…(18まで)> → out/a0.jpg, a1.jpg
cd D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/w_zu; . ../../face/env.sh
G="bash ../gpu.sh"; [ $1 = sozai ] && G=""; timeout 170 $G node zu.mjs $1 still out/s1 $2 | tail -3
python - $2 <<'P'
import sys,os
from PIL import Image
T=[float(v) for v in sys.argv[1].split(',')]
for k in range(2):
    S=Image.new('RGB',(2400,1350))
    for i,t in enumerate(T[k*9:k*9+9]):
        f=f'out/s1/s{round(t*30):05d}.jpg'
        if os.path.exists(f): S.paste(Image.open(f).resize((800,450),3),(i%3*800,i//3*450))
    S.save(f'out/a{k}.jpg',quality=88)
P
