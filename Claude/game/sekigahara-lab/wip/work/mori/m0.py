from lib import *
print('sh',D['sh'],[h(*q) for q in D['sh']])
# 山の峰
j,i=np.unravel_index(H.argmax(),H.shape); print('max',H.max(),x0+i*st,z0+j*st)
TR=[[1690, 1020], [1600, 890], [1540, 760], [1490, 640], [1400, 560], [1325, 480], [1285, 370], [1270, 260], [1292, 170], [1330, 95], [1348, 20], [1345, -60], [1290, -140], [1250, -230], [1235, -380], [1195, -540], [1140, -660], [1080, -780]]
print([round(h(*q)) for q in TR])
im=base(N); d=ImageDraw.Draw(im)
for gx in range(-500,3600,500):
    d.line([P(gx,z0),P(gx,z0+nz*st)],fill=(255,255,255),width=1); tx(d,gx,z0,str(gx),14)
for gz in range(-1500,2300,500):
    d.line([P(x0,gz),P(x0+nx*st,gz)],fill=(255,255,255),width=1); tx(d,x0,gz,str(gz),14)
dots(d,D['c'])
line(d,TR,(255,230,60),3)
im.save('m0.jpg',quality=88)
for m,t,c,l in O:
    import collections; g=collections.defaultdict(list)
    for i,x,z in c:g[i].append((x,z))
    print(m,{k:tuple(int(v) for v in np.mean(q,0)) for k,q in g.items() if k.startswith(('mori','kik'))},l)
