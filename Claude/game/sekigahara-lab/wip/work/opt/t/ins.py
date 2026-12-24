import json; e=[x for x in json.load(open('sita3.json')) if x['n']=='e4'][0]
for f in ('taau.mjs','taau2.mjs'):
    s=open(f,encoding='utf-8').read(); s=s.replace("d: { t: 11, js: D1","e: { t: 11, js: %s, warm: 40, v: [1700, 640] }, d: { t: 11, js: D1"%json.dumps(e['js']),1); open(f,'w',encoding='utf-8',newline='\n').write(s)
