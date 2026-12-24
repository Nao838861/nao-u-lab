import json
from PIL import Image,ImageDraw
def mask(i):
    G=json.load(open('fit/guide.json',encoding='utf-8'))[i];M=Image.new('L',(480,558));C=G['co'][:G['far'][1]] if 'far' in G else G['co'];J=G.get('jw',[]);tp=G.get('hr',[[C[0][0],C[0][1]-80],[J[-1][0] if J else C[-1][0],C[0][1]-80]]);sb=G.get('sb',[]);ImageDraw.Draw(M).polygon([tuple(q) for q in [*tp[:6],*(sb[:5] if sb else []),*reversed(J),*reversed(C)]],fill=255);return M
