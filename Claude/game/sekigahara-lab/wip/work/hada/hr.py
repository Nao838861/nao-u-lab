# 解いた光を、台に渡す光の列へ： L(id)。描画の指示 python hr.py 出力.json id:mode …
import json,sys,numpy as np
D=np.load('hikari/dirs.npy');O=json.load(open('../face/fit/fit.json',encoding='utf-8'));Hk=lambda:json.load(open('hikari/hikari.json'))
def L(h,key=1,nk=48,rad=17):
    d=np.array(h['key']['dir']);a=np.cross(d,[0,1,0.01]);a/=np.linalg.norm(a);b=np.cross(d,a);o=[]
    for i in range(nk): r=np.tan(np.radians(rad))*np.sqrt((i+.5)/nk);t=2.39996*i;v=d+a*r*np.cos(t)+b*r*np.sin(t);o.append([*v/np.linalg.norm(v),*np.array(h['key']['rgb'])*key/nk])
    f=np.array(h['fill']['dir']);a=np.cross(f,[0,1,.01]);a/=np.linalg.norm(a);b=np.cross(f,a)
    for i in range(12): r=.45*np.sqrt((i+.5)/12);t=2.39996*i;v=f+a*r*np.cos(t)+b*r*np.sin(t);o.append([*v/np.linalg.norm(v),*np.array(h['fill']['rgb'])/12])
    for v in D: o.append([*v,*np.array(h['sky'] if v[1]>0 else h['ground'])*4/len(D)])
    return [[round(float(q),5) for q in v] for v in o]
if __name__=='__main__':
    H=Hk();S=[]
    for a in sys.argv[2:]:
        i,m=a.split(':');S.append(dict(id=i,cam=O[i]['c1'],L=L(H[i]),mode=int(m),bg=[.055,.07,.066]))
    json.dump(S,open(sys.argv[1],'w'))
