import re,base64,io,json,numpy as np
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
t=open('../w_map/site/data/ground.js',encoding='utf8').read()
im={}
for k,u in re.findall(r'window\.(GROUND_\w+)="data:image/\w+;base64,([^"]+)"',t):
    b=base64.b64decode(u); i=Image.open(io.BytesIO(b)); print(k,i.size,i.mode,len(b)); i.load(); im[k]=i
    if 'JPG' in k: open(k+'.jpg','wb').write(b)
    else: i.save(k+'.png')
t=open('../w_map/site/data/trees.js',encoding='utf8').read()
b=base64.b64decode(re.search(r'GROUND_TREES="data:image/png;base64,([^"]+)"',t).group(1)); i=Image.open(io.BytesIO(b)); print(i.size,i.mode,i.convert('RGB').getcolors()); i.convert('RGB').save('GROUND_TREES.png'); print(t[t.index('WARA'):][:200])
im['GROUND_JPG'].resize((1340,857)).save('v_map.jpg')
