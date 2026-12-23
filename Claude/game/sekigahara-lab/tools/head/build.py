import numpy as np,re,sys
D='/home/claude/mh/repo/makehuman/data/';V=[];F=[];g=None;G={}
UV=[]
for l in open(D+'3dobjs/base.obj'):
    s=l.split()
    if not s: continue
    if s[0]=='v': V.append([float(x) for x in s[1:4]])
    elif s[0]=='vt': UV.append([float(x) for x in s[1:3]])
    elif s[0]=='g': g=s[1]
    elif s[0]=='f': G.setdefault(g,[]).append([int(x.split('/')[0])-1 for x in s[1:]])
V=np.array(V);N=len(V)
def T(*names):
    d=np.zeros((N,3))
    for n in names:
        k=1.
        if isinstance(n,tuple): n,k=n
        for l in open(D+'targets/'+n+'.target'):
            if l[0]=='#': continue
            s=l.split()
            if len(s)==4: d[int(s[0])]+=k*np.array([float(x) for x in s[1:]])
    return d
def LR(n,k=1.): return [(n.replace('#','l'),k),(n.replace('#','r'),k)]
M='macrodetails/'
yng=T(M+'asian-male-young',M+'universal-male-young-averagemuscle-averageweight')
B=V+yng+T('eyes/l-eye-epicanthus-in','eyes/r-eye-epicanthus-in',('head/head-age-incr',.25))*1.0*np.array([1,1,1])
old=T(M+'asian-male-old',M+'universal-male-old-averagemuscle-averageweight')-yng+T(('head/head-age-incr',.6),*LR('eyes/#-eye-bag-incr',.6))
fat=T('head/head-fat-incr',*LR('cheek/#-cheek-volume-incr',.7),('chin/chin-jaw-drop-incr',.4) if 0 else ('head/head-round',.5))
A=T('nose/nose-hump-incr',('nose/nose-scale-depth-incr',.6),('head/head-square',.6),*LR('cheek/#-cheek-bones-incr',.9),('head/head-scale-vert-incr',.35),*LR('cheek/#-cheek-volume-decr',.6))
C=T(('nose/nose-width2-incr',.7),('nose/nose-scale-vert-decr',.5),('head/head-triangular',.6),*LR('eyes/#-eye-scale-decr',.6),*LR('eyes/#-eye-eyefold-down',.7),('head/head-scale-horiz-incr',.4))
import glob,os
U='expression/units/asian/';print([os.path.basename(x)[:-7] for x in glob.glob(D+'targets/'+U+'*')])
J={k:V[np.unique([i for f in v for i in f])].mean(0) for k,v in G.items() if k.startswith('joint')}
if __name__=='__main__':
    for k in ['joint-head','joint-neck','joint-l-eye','joint-l-hand','joint-l-finger-1-1','joint-mouth','joint-jaw']: print(k,J.get(k))
    print([k for k in J][:80]); print({k:len(v) for k,v in G.items() if not k.startswith('joint')})
    b=np.unique([i for f in G['body'] for i in f]);print(B[b].min(0),B[b].max(0));h=b[B[b][:,1]>6.0];print('head verts',len(h),B[h].min(0),B[h].max(0))
