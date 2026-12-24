import json,sys
for r in json.load(open(sys.argv[1]+'/log.json',encoding='utf-8')):
    s=round(r['t']*3600); w={}
    for q in r['wp']: w.setdefault((q[1],q[2]),[]).append(q[3])
    print(r['f'][:-4],f"{s//3600}:{s//60%60:02}:{s%60:02}",r['s'],'高',r['h'],'近',r['near'],'視',r['fov'],[k for k in r['b'].split() if k in('peek','cine','closetalk','slow')],r['card'],'|',r['notice'][:30],'|',[x[:16] for x in r['talk']],'人',r['n'],'跳',{f'{a}{b}':(len(v),max(v)) for (a,b),v in w.items()},'音',r['lv'],len(r['sn']))
