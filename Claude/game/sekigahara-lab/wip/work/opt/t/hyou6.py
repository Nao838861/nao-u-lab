import json,sys,glob,re,os
sys.stdout.reconfigure(encoding='utf-8'); D=sys.argv[1]; f=D+'/kaizou6.jsonl' if os.path.isdir(D) else D; R={}
for l in open(f,encoding='utf-8'): r=json.loads(l); R.setdefault(r['scene'],[]).append(r)
print('| 場面 | いちばん近い地面まで | 自動で選ぶ解像度 | 100% ms 下20%／中央 | 75% ms 下20%／中央 | 差（下20%） | 100% で 16.6ms に対する余裕 | G-buffer の三角形 |\n|---|---|---|---|---|---|---|---|')
for s in ['盆地','高い俯瞰','中空','乱戦','騎馬','武将']:
    for r in R.get(s,[])[-1:]: a,b=r['p20'],r['p50']; print(f"| {s} | {r['near']:.1f}m | {'100%' if r['auto'] else '75%'} | {a[0]:.1f}／{b[0]:.1f} | {a[1]:.1f}／{b[1]:.1f} | {a[1]-a[0]:+.1f} | {16.6-a[0]:+.1f} | {r['tri']/1e6:.1f}M |")
if os.path.isdir(D):
    print('\np242（切→入）'); [print('- '+l.strip()) for g in sorted(glob.glob(D+'/pal_*.txt')) for l in open(g,encoding='utf-8',errors='replace') if ' pal: ' in l]
