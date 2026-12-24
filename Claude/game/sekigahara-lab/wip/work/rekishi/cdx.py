import re,glob,sys,os
H=sys.argv[1:]
F=[p for d in ['11/28','11/29','11/30','12/01','12/02','12/05','12/06','12/07'] for p in glob.glob(f'C:/Users/owner/.codex/sessions/2026/{d}/*.jsonl')]
print(len(F),'記録')
for p in F:
    t=open(p,encoding='utf8',errors='ignore').read()
    for h in H:
        i=t.find(h[:7])
        if i<0: continue
        ls=t.rfind('\n',0,i)+1; ts=re.search(r'"timestamp":\s*"([^"]+)"',t[ls:ls+200])
        ms=[(x.start(),x.group(1)) for x in re.finditer(r'"model":\s*"([^"]+)"',t)]
        b=[v for s,v in ms if s<i]
        gc=bool(re.search(r'git[^"\n]{0,80}commit',t[max(0,i-60000):i]))
        print(h,os.path.basename(p)[8:27],'最初に出る時刻(UTC)',ts and ts.group(1)[:19],'直前のモデル',b[-1] if b else None,'全体',sorted({v for _,v in ms}),'直前にcommitの命令' if gc else '')
