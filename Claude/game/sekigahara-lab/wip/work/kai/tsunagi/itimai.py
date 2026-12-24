import tobira as t,d2,sys
if __name__=='__main__':
    c=d2.C[2]; f=t.K+'rec/'+c['v']+'.mp4'; im=t.frame(f,.05); t.bridge(t.O+'z.mp4',d2.PARTS,1,2,c['q'],None,im,im); t.ff('-ss',2.5,'-i',t.O+'z.mp4','-frames:v',1,t.O+'z.jpg')
