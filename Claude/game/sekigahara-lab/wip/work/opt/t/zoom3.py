import numpy as np; from PIL import Image
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; C=Image.new('RGB',(1930,2090))
R=[('c',2050,860,210,170),('b',0,0,0,0),('f',2560,1240,210,170),('d',1960,840,210,170),('a',2160,1560,210,170)]; j=0
for k,x,y,w,h in R:
    if not w: continue
    for i,q in enumerate(('n','t75','t67')): C.paste(Image.fromarray(np.fromfile(f'{B}out/taau/{k}_{q}.rgb',np.uint8).reshape(2160,3840,3)[::-1][y:y+h,x:x+w]).resize((w*3,h*3),0),(i*645,j*522))
    j+=1
C.save(B+'taau/zoom3x.png')
