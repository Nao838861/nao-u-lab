cd /d/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai/w_kabuto; export PYTHONUTF8=1; mkdir -p $1; python hon.py | cut -c300-; bash ../gpu.sh node ../../face/hlab.mjs n3 show $1/hon.jpg spec.json 1 720 900; python - $1 <<'P'
import sys;from PIL import Image
o=sys.argv[1];p=Image.open('s/sakon.jpg').convert('RGB');m=Image.open(o+'/hon.jpg').convert('RGB');S=Image.new('RGB',(2160,900));[S.paste(q,(i*720,0)) for i,q in enumerate((p,m,Image.blend(p,m,.5)))];S.save(o+'/hon3.jpg',quality=90)
for n,q in dict(bowlL=(230,120,300,150),bowlR=(420,120,480,200),brim=(390,240,430,255),shi=(530,370,600,410),fuk=(470,225,505,250),dai=(230,215,360,245),lamp=(275,165,330,205),neck=(400,600,430,660),mune=(300,820,600,845)).items(): print(n,*['#%02x%02x%02x'%i.crop(q).resize((1,1),Image.BOX).getpixel((0,0)) for i in (p,m)])
P
