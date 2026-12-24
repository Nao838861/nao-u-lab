# seq2mp4.py <連番のフォルダ> <頭の字> … 文字なしの連番を1本の mp4 と並びの表にして、枚数と画の近さを確かめる（消すのは別）
import sys,os,subprocess,json,random
import numpy as np
from PIL import Image
from io import BytesIO
R='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/kuz/'; d,p=sys.argv[1:3]; fs=sorted(f for f in os.listdir(R+d) if f[0]==p and f.endswith('.jpg')); o=f'{R}mov/{d}_{p}.mp4'; os.makedirs(R+'mov',exist_ok=True)
q=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','medium','-crf','14','-g','30','-bf','2','-pix_fmt','yuv420p',o],stdin=subprocess.PIPE)
for f in fs: q.stdin.write(open(f'{R}{d}/{f}','rb').read())
q.stdin.close(); assert q.wait()==0
json.dump([f[:-4] for f in fs],open(f'{R}mov/{d}_{p}.json','w'))
n=int(subprocess.run(['ffprobe','-v','error','-count_packets','-select_streams','v','-show_entries','stream=nb_read_packets','-of','csv=p=0',o],capture_output=True,text=True).stdout.strip().strip(',')); P=[]
for i in sorted({0,len(fs)-1,*random.sample(range(len(fs)),min(4,len(fs)))}):
    b=subprocess.run(['ffmpeg','-v','error','-ss',f'{max(0,(i-.4)/30):.5f}','-i',o,'-frames:v','1','-f','image2pipe','-c:v','png','-'],capture_output=True).stdout
    a=np.asarray(Image.open(BytesIO(b)).convert('RGB'),float); c=np.asarray(Image.open(f'{R}{d}/{fs[i]}').convert('RGB'),float); P.append(round(10*np.log10(65025/max(1e-6,((a-c)**2).mean())),1))
print(d,p,'枚',len(fs),'動画',n,'PSNR',P,'MB',round(os.path.getsize(o)/1e6),'元MB',round(sum(os.path.getsize(f'{R}{d}/{f}') for f in fs)/1e6))
