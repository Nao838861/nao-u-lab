# 体の向きと、胴の上の縁・段・肩上・襟を、左右対称の形で解く
import json; from toku import *
B=dict(fuchi=[[230,782],[236,775],[250,772],[300,765],[350,762],[440,761],[500,763],[560,767],[620,775],[660,783],[674,791]],
 dan1=[[235,823],[280,812],[340,807],[400,806],[500,808],[560,814],[620,822],[668,832]],dan2=[[220,870],[260,861],[310,855],[400,850],[480,850],[560,857],[620,867],[694,886]],
 kiL=[[262,765],[240,725],[215,690],[190,665]],koL=[[232,780],[200,738],[166,692]],kiR=[[623,773],[612,730],[595,685],[575,640]],koR=[[674,792],[668,760],[661,720]],
 siL=[[245,550],[290,590],[350,632],[400,668],[433,697]],soL=[[262,580],[300,612],[350,658],[400,708],[443,761]],siR=[[492,562],[478,590],[460,630],[445,665],[433,697]],soR=[[510,580],[508,620],[500,660],[480,715],[462,761]],
 muL=[[208,550],[190,590],[180,615]],muR=[[515,560],[540,600],[556,635]])
B={k:np.array(v,float) for k,v in B.items()}
N1=dict(yw=30,pi=0,ro=0,tx=0,tz=0,a=192,b=152,cz=4,y0=-170,ty=-40,s=1,A=50,sg=6,h1=23,h2=45,da=5, kx=100,kw=48,ky=-90,kz=70,kt=60, nx=62,ny=-75,nz=20,vz=95,vy=-150,wb=30,mx=95,my=-85,mz=0)
S1=dict(yw=20,pi=4,ro=4,tx=25,tz=20,a=1,b=1,cz=1,y0=1,ty=25,s=.0005,A=12,sg=8,h1=8,h2=10,da=5,kx=15,kw=10,ky=20,kz=20,kt=20,nx=10,ny=15,nz=20,vz=15,vy=25,wb=8,mx=15,my=15,mz=20)
K1=list(N1)
def bez(a,b,c,n=16):t=np.linspace(0,1,n)[:,None];return (1-t)**2*np.array(a,float)+2*t*(1-t)*np.array(b,float)+t*t*np.array(c,float)
def body(v):
    R=rot([v['pi'],v['yw'],v['ro']]);T=lambda p:(np.asarray(p,float)*v['s'])@R.T+[v['tx'],v['ty'],v['tz']]
    def arc(y,o=0,A=v['A']):
        a=np.linspace(-A,A,41)*r;return np.stack([(v['a']+o)*np.sin(a),y+v['sg']*(a/(A*r))**2*-1,v['cz']+(v['b']+o)*np.cos(a)],-1)
    e=arc(v['y0'])
    def strap(s,u):
        X=(e[-1] if s>0 else e[0]);x=X[0]-s*(1-u)*v['kw'];zz=np.interp(abs(x),np.abs(e[20:,0]),e[20:,2]);return bez([x,X[1],zz],[s*(v['kx']+u*v['kw']*.9),(v['y0']+v['ky'])/2,v['kz']+v['kt']*.6],[s*(v['kx']-20+u*v['kw']*.9),v['ky'],v['kz']-20])
    def eri(s,o):  # 白い襟：首の横から、胸の合わせ目へ
        return bez([s*(v['nx']+o*8),v['ny']-o*6,v['nz']],[s*(v['nx']*.75+o*22),(v['ny']+v['vy'])/2,v['vz']*.9],[0+s*o*18*0,v['vy']-o*(-v['vy']+v['y0'])*-1*1.0,v['vz']+4])
    return T,arc,e,strap,eri
def res1(x,det=0):
    v={k:N1[k]+x[i]*S1[k] for i,k in enumerate(K1)};T,arc,e,strap,eri=body(v);P=lambda p:proj(T(p));o={}
    o['胴の上の縁']=np.vstack([seg(B['fuchi'],P(e)),P(e)[0]-B['fuchi'][0],P(e)[-1]-B['fuchi'][-1]])
    e1=arc(v['y0']-v['h1'],2,v['A']+v['da']*.4);e2=arc(v['y0']-v['h2'],4,v['A']+v['da']);o['胴の段']=np.vstack([seg(B['dan1'],P(e1)),seg(B['dan2'],P(e2))])
    o['肩上']=np.vstack([seg(B[g],P(strap(s,u))) for g,s,u in(('kiL',-1,0),('koL',-1,1),('kiR',1,0),('koR',1,1))])
    o['白い襟の内']=np.vstack([seg(B['siL'],P(eri(-1,0))),seg(B['siR'],P(eri(1,0)))])
    if det:return v,o
    return np.concatenate([np.ravel(q) for q in o.values()]+[x*1.5])
if __name__=='__main__':
    s=least_squares(res1,np.zeros(len(K1)),loss='soft_l1',f_scale=5,max_nfev=80);v,o=res1(s.x,1);print({k:round(float(q),1) for k,q in v.items()})
    for k,q in o.items():m=mag(q)*MM;print(k,'中央 %.2f 最大 %.2f mm'%(np.median(m),m.max()))
    json.dump({k:float(q) for k,q in v.items()},open('mune.json','w'))
