# 左近の回ごとの値を1つに： kiroku/sakon_trace.json
import json,os,re,numpy as np
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/kiroku/';J=lambda p:json.load(open(p,encoding='utf-8')) if os.path.exists(p) else None
O=[];
for d in sorted(os.listdir(F+'sakon')):
    if not re.match(r'\d\d_',d) or not os.path.isdir(F+'sakon/'+d): continue
    P=F+'sakon/'+d+'/';h=J(P+'hyou.json');s=J(P+'sen.json');f=J(P+'fit.json');e={'kai':d,'hyou':h and h['tab'],'cam':h and h.get('cam'),'sen':s and s.get('sakon',{}).get('lines'),'FIT':f and f.get('sakon',{}).get('F')}
    sp=J(P+'spec.json')
    if sp and 'L' in sp[0]: L=np.array(sp[0]['L']);w=L[:,3:].sum(1);e['hikari']={'gokei':L[:,3:].sum(0).round(3).tolist(),'muki':((L[:,:3]*w[:,None]).sum(0)/w.sum()).round(3).tolist()}
    if os.path.exists(P+'kao.js'):
        k=open(P+'kao.js',encoding='utf-8').read()
        for n in('SC','WX','EB','HIMO'):
            m=re.search(r'\bsakon: (\[.*?\]),?\n',k[k.find('const '+n):]) if ('const '+n) in k else None
            if m and n in('SC','EB'): e[n]=m[1]
    if 'shippai' in d: e['chui']='形が反映されていない回（評価に使わない）'
    O.append(e)
G=J('D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/guide.json')['sakon']
json.dump({'id':'sakon','setsumei':'cam=[yaw,pitch,roll(度),px/m,tx,ty]。画は 480x558。sen は各部位の投影点、shozo は肖像の線。hyou は中央値と90%値(mm)。hikari が回で違うため、明暗の差は回どうしを単純に比べられない','shozo':G,'kai':O},open(F+'sakon_trace.json','w',encoding='utf-8'),ensure_ascii=False)
print(len(O),'回',os.path.getsize(F+'sakon_trace.json')//1024,'KB')
c=None
for e in O:
    k=e.get('hikari') and e['hikari']['gokei']
    if k!=c: print('光が変わった回',e['kai'],e.get('hikari'));c=k
