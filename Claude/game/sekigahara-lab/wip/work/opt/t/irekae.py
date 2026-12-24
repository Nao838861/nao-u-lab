import sys,subprocess as sp,numpy as np
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'
for f in sys.argv[1:]:
    v=np.frombuffer(sp.run(['ffmpeg','-loglevel','error','-i',B+f+'.mkv','-vf','scale=240:270:flags=area,format=gray','-f','rawvideo','-'],stdout=sp.PIPE).stdout,np.uint8).reshape(-1,270,240).astype(float)
    D=lambda a,b:np.abs(v[a]-v[b]).mean(); bad=[i for i in range(len(v)-3) if D(i,i+2)<D(i,i+1)*.98 and D(i+1,i+3)<D(i+2,i+3)*.98]
    print(f,len(v),'入れ替わり',bad)
