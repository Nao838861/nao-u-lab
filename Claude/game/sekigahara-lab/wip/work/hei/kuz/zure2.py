import re,base64,gzip,json,glob,struct
for t in (49500,):
    f=glob.glob(f'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/hei/w_kz/site/data/replay/{t}-*.js')[0]; d=gzip.decompress(base64.b64decode(re.search(r"point='([^']+)'",open(f).read()).group(1))); n=struct.unpack('<I',d[:4])[0]; j=json.loads(d[4:4+n]); T=j['tables'][0]; r=dict(zip(T['columns'],T['rows'][0])); print({k:str(v)[:900] for k,v in r['flags'].items()}); 
    for e in r['log']:
        if e['t']>46600: print(e['t'],round((e['t']-49194)),{k:v for k,v in e.items() if k!='t'} if len(str(e))<300 else str(e)[:200])
