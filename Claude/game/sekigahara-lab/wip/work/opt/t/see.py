import numpy as np,sys; from PIL import Image
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'
for f in sys.argv[1:]: Image.fromarray(np.fromfile(O+f+'.rgb',np.uint8).reshape(2160,3840,3)[::-1]).save(O+f+'.png'); Image.open(O+f+'.png').resize((1920,1080)).save(O+f+'_s.jpg')
