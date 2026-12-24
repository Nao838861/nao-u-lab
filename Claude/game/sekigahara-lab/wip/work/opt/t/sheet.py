# 一覧画像。python sheet.py <出力> <コマ番号>
import sys,os,glob,numpy as np
from PIL import Image
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/'; a,k=sys.argv[1:3]; w,h=map(int,open(O+a+'/size.txt').read().split()); F=sorted(glob.glob(O+a+'/*_'+k+'.rgba')); I=[Image.fromarray(np.frombuffer(open(f,'rb').read(),np.uint8).reshape(h,w,4)[::-1,:,:3]).resize((960,540)) for f in F]; c=2; R=(len(I)+1)//2; S=Image.new('RGB',(960*c,540*R)); [S.paste(im,(960*(i%c),540*(i//c))) for i,im in enumerate(I)]; S.save(O+a+'_sheet'+k+'.jpg',quality=85); print([os.path.basename(f) for f in F])
