# himo.json / sc.json / fude.json → kao.js の HIMO・SC・FUDE、ig は FIT の行へ
import json,re,os
p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
for n,f in(('HIMO','himo'),('SC','sc'),('FUDE','fude'),('WX','wx'),('EB','eb'),('NP','np')):
    if not os.path.exists(f'fit/{f}.json'): continue
    t=f'export const {n} = '+json.dumps(json.load(open(f'fit/{f}.json')),separators=(',',':'))+';\n';a=s.index(f'export const {n} = ');b=s.index('\n',a)+1;s=s[:a]+t+s[b:]
if os.path.exists('fit/ig.json'):
    for i,v in json.load(open('fit/ig.json')).items():
        a=s.index(f'\n  {i}: {{',s.index('export const FIT = {'))+1;b=s.index('\n',a);l=re.sub(r', ig: \[[^\]]*\]','',s[a:b]);l=l.replace(', b: ',f', ig: {json.dumps(v)}, b: ',1);s=s[:a]+l+s[b:]
open(p,'w',encoding='utf-8',newline='\n').write(s)
