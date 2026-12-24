import json,sys
from PIL import Image,ImageDraw
a=Image.open('pc/kobayakawa.jpg').convert('RGB').resize((960,1116));d=ImageDraw.Draw(a);J=json.load(open('fit/x/kb_kami.json'))
for k,c in(('H','#f0f'),('S','#0cf'),('B','#ff0')):
    for x,y,*_ in J[k]: d.rectangle((x*2,y*2,x*2+1+(k=='B'),y*2+1+(k=='B')),fill=c)
a.save('fit/zz5.jpg',quality=88)
