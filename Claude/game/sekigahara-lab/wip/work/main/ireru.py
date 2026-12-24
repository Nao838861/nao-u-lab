# 本体へ入れる： python ireru.py <基準の写し> <新しい写し>   差のあるファイルだけを三方マージで本体に当てる。CLAUDE.md は両方の行を残す
import sys,os,subprocess
W='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/main/'; L='D:/AI/Nao_u_BOT/Claude/game/sekigahara-lab/'; B=W+sys.argv[1]+'/'; N=W+sys.argv[2]+'/'
rd=lambda p: open(p,'rb').read() if os.path.exists(p) else None
def files(r): return {os.path.relpath(os.path.join(d,f),r).replace('\\','/') for d,_,fs in os.walk(r) if '__pycache__' not in d for f in fs}
bad=0
for f in sorted(files(N)-{'tests/_exp.mjs','tests/_rec.mjs'}):
    b,n,l=rd(B+f),rd(N+f),rd(L+f)
    if b==n or n==l: continue
    if b==l: how='入' if l is not None else '新'; out=n
    elif b is None or l is None: print('衝突',f); bad=1; continue
    else:
        open(W+'_m','wb').write(l); r=subprocess.run(['git','merge-file','-q']+(['--union'] if f=='CLAUDE.md' else [])+[W+'_m',B+f,N+f]).returncode; out=rd(W+'_m'); os.remove(W+'_m')
        if r: print('衝突',f); bad=1; continue
        how='合'
    os.makedirs(os.path.dirname(L+f) or L,exist_ok=True); open(L+f,'wb').write(out); print(how,f)
print('消えた物',sorted(files(B)-files(N)) or 'なし'); sys.exit(bad)
