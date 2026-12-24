# go.sh <出力>  当てて、撮って、並べる
cd /d/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/w_kabuto; export PYTHONUTF8=1; python p212.py s && bash ../gpu.sh node shot.mjs $1 all && python - $1 <<'P'
import sys;from PIL import Image
o=sys.argv[1];p=Image.open('s/sakon.jpg').convert('RGB').resize((1440,1800),Image.LANCZOS);m=Image.open(o+'/3d.jpg')
S=Image.new('RGB',(2160,900));[S.paste(q.resize((720,900),Image.LANCZOS),(i*720,0)) for i,q in enumerate((p,m,Image.blend(p,m,.5)))];S.save(o+'/hikaku.jpg',quality=88)
S=Image.new('RGB',(2160,675));[S.paste(Image.open(f'{o}/mawari{i}.jpg').resize((540,675)),(i*540,0)) for i in range(4)];S.save(o+'/mawari.jpg',quality=85)
P
