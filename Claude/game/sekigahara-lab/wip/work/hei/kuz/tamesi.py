import subprocess,json,numpy as np; from PIL import Image; from io import BytesIO
for k,d in (('H4c_f','H4c'),('K_f','K'),('Z_f','Z'),('I_f','I'),('M5c_f','M5c'),('M5d_f','M5d'),('K_x','K'),('Z_x','Z'),('I_x','I')):
    L=json.load(open(f'mov/{k}.json')); s=(len(L)//2)//45*45
    b=subprocess.run(['ffmpeg','-v','error','-ss',str(max(0,(s-.4)/30)),'-i',f'mov/{k}.mp4','-frames:v','45','-f','image2pipe','-c:v','mjpeg','-q:v','2','-pix_fmt','yuvj420p','-'],capture_output=True).stdout
    im=[]; i=0
    while (i:=b.find(b'\xff\xd8\xff',i))>=0: e=b.find(b'\xff\xd9',i); im.append(b[i:e+2]); i=e+2
    r=[]
    for j in (0,min(20,len(im)-1),len(im)-1):
        a=np.asarray(Image.open(BytesIO(im[j])).convert('RGB'),float); P=lambda q:10*np.log10(65025/((a-np.asarray(Image.open(f'{d}/{L[q]}.jpg').convert('RGB'),float))**2).mean()); r.append((round(P(s+j),1), round(P(min(len(L)-1,s+j+1)),1)))
    print(k,len(im),min(45,len(L)-s),r)
