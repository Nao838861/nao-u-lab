import os,re
R='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work'; tot={}
for d,ds,fs in os.walk(R):
    # 写し（site を持つフォルダ）と一時物は中へ入らない
    ds[:]=[x for x in ds if x not in('tmp','__pycache__','slots','site_keep_tmp') and not (os.path.isdir(d+'/'+x+'/site') and not (x.endswith('_files') or x=='shared'))]
    rel=os.path.relpath(d,R).replace('\\','/')
    for f in fs:
        e=os.path.splitext(f)[1].lower(); k=('/'.join(rel.split('/')[:2]),e); s=os.path.getsize(d+'/'+f); n,t=tot.get(k,(0,0)); tot[k]=(n+1,t+s)
by={}
for (a,e),(n,s) in tot.items(): by.setdefault(a,[]).append((s,n,e))
for a in sorted(by): print(a,' '.join(f'{e or "-"}:{n}/{s/1e6:.1f}M' for s,n,e in sorted(by[a],reverse=True)[:6]))
