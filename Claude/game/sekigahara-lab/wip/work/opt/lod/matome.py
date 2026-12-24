import json,sys,re
D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/lod/'
def cls(n):
    if n in('HERO','FUR'): return n
    m=re.search(r'LOD(\d)',n); l=m and m[1]
    if '馬' in n: return '騎馬・大将 LOD'+l
    if '他の兵形' in n or n.startswith('他 LOD'): return '倒れた兵・大将の道具 LOD'+l
    if m: return '人 LOD'+l
    if n.startswith('草'): return '草'
    return 'その他（木・地形・建物）'
for s in sys.argv[1:]:
    J=json.load(open(D+'uchi_%s.json'%s,encoding='utf8')); print('==',s,'fov',round(J['fov'],1))
    for v in ('gbuf','影0','影1'):
        q=J['out'].get(v)
        if not q: continue
        A={}
        for o in q['all']:
            c=A.setdefault(cls(o['name']) if v=='gbuf' or True else '',dict(tri=0,inst=0,h=[0]*5,ht=0,mn=1e9,mx=0,sub=[])); c['tri']+=o['tri']; c['inst']+=o['inst']
            if 'hist' in o:
                w=o['tri']*(1-sum(o.get('waste',[0]))); c['h']=[a+b*w for a,b in zip(c['h'],o['hist'])]; c['ht']+=w; c['mn']=min(c['mn'],o['d'][0] or 1e9); c['mx']=max(c['mx'],o['d'][1] or 0)
            c['sub'].append((o['tri'],o['name'],o['inst'],o['per'],o.get('waste'),o.get('mean'),o.get('d')))
        T=sum(a['tri'] for a in A.values()); print(' ',v,'計 %.2fM'%(T/1e6)); H=[0]*5; HT=0
        for k,a in sorted(A.items(),key=lambda z:-z[1]['tri']):
            if a['tri']<T*.004: continue
            p=[x/a['ht'] if a['ht'] else 0 for x in a['h']]; H=[x+y for x,y in zip(H,a['h'])]; HT+=a['ht']
            print('    %-22s %6.2fM %4.1f%% 体%7d %s'%(k,a['tri']/1e6,a['tri']/T*100,a['inst'],'<.25px %2.0f%% <1px %2.0f%% <4px %2.0f%%  %.0f〜%.0fm'%(p[0]*100,(p[0]+p[1])*100,sum(p[:3])*100,a['mn'],a['mx']) if a['ht'] and v=='gbuf' else ''))
            if '-s' in sys.argv[0:1] or v=='gbuf':
                for t in sorted(a['sub'],key=lambda z:-z[0])[:4 if '草' in k else 3 if 'その' in k else 0]: print('        ',t[1],'%.2fM 体%d ×%d'%(t[0]/1e6,t[2],t[3]),'範囲外%.0f%% 画面外%.0f%%'%(t[4][0]*100,t[4][1]*100) if t[4] else '','平均%s px'%t[5])
        if v=='gbuf' and HT: print('    全体 <.25px %.0f%% <1px %.0f%% <4px %.0f%%（大きさを出せた分 %.0f%%）'%(H[0]/HT*100,(H[0]+H[1])/HT*100,sum(H[:3])/HT*100,HT/T*100))
