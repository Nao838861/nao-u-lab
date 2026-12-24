import json
H=json.load(open('fit/himo.json'));p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
t='export const HIMO = '+json.dumps(H,separators=(',',':'))+';\n'
if 'export const HIMO = ' in s: a=s.index('export const HIMO = ');b=s.index('\n',a)+1;s=s[:a]+t+s[b:]
else: a=s.index('/**') if False else s.index('export const face = ');s=s[:a]+'// 肖像の顎紐の線を、解いたカメラから逆投影して顔の面に載せた折れ線（m）\n'+t+s[a:]
open(p,'w',encoding='utf-8',newline='\n').write(s)
