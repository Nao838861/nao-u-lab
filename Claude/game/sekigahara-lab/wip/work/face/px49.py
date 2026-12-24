# 49回目：陰は上だけ＋狭い隅だけ、下まぶたの縁は湿った桃色、黒目は角膜の丸みの向きにする
p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
r("r = hypot(dx, dy); if (r < a) a = r; if (dy > dx * .8 && r < u) u = r; } u *= B.R1 * 1000; a *= B.R1 * 1000;","r = hypot(dx, dy); if (dy > dx * .8 && r < u) u = r; if (-dy > dx * .8 && r < a) a = r; } u *= B.R1 * 1000; a = min(u + a * B.R1 * 1000, 20);")
r("    c.set(q, i * 3); }\n","    if (k.oc && K.inn[i] > .02 && y > 1.52 && y < 1.548 && z > .03 && abs(X - EYE[0]) < .017 && -K.m5[i * 3 + 1] < lidMax * .15) cover(.75, [.46, .19, .135]); // 下まぶたの縁の湿った桃色\n    c.set(q, i * 3); }\n")
r("at('m5', M5, 3); return g; };","at('m5', M5, 3); return g; }, cornea = (g) => { const N = g.attributes.normal.array, P = g.attributes.position.array, S = 32, per = (ne - E.n0) / 2; for (const s of [-1, 1]) { const F = gaze(k, s)[0], v0 = E.n0 + (s > 0 ? per : 0), C = W(s * EYE[0], EYE[1], EYE[2], [0, 0, 0], true).slice(); for (let i = 0; i < 1 + 6 * S; i++) { const v = v0 + i, u = [0, 1, 2].map((d) => P[v * 3 + d] - C[d]), a = u[0] * F[0] + u[1] * F[1] + u[2] * F[2], w = 1 + 1.3 * (i > 5 * S ? 0 : i > 4 * S ? .5 : 1), n = u.map((e, d) => F[d] * a + (e - F[d] * a) * w), l = hypot(...n); for (let d = 0; d < 3; d++) N[v * 3 + d] = n[d] / l; } } return g; }; // 角膜：黒目の面の向きを強く丸めて、照り返しを小さくする")
r("mk(ep, E.ix, ec, ea, E.bn, E.m4, new Float32Array(ne * 3))]","cornea(mk(ep, E.ix, ec, ea, E.bn, E.m4, new Float32Array(ne * 3)))]")
s=s.replace("oc: [.13, 2.8, 2.5]","oc: [.13, 2.8, 3.2]",1)
open(p,'w',encoding='utf-8',newline='\n').write(s)
p='n2/site/js/lords.js';s=open(p,encoding='utf-8').read()
if "r * 1.7, 2)" in s: s=s.replace("knot(V3(m.p[s].at(-1)), r * 1.7, 2)","knot(V3(m.p[s].at(-1)), r * 2.3, 3)");open(p,'w',encoding='utf-8',newline='\n').write(s)
s=open('ke47.py',encoding='utf-8').read();a=s.index("import json as _j")
add='''B0=[[a,b,c] for a,b,c in br[0]['f']]
br[0].update(b=.50,g=[0,.32],d=[.8,1,1,1,1,.55,.15],te=.7,rt=.2,ra=.22)
br[1].update(n=760,w=.00015,b=1.25,g=[.2,.9],l=[.12,.34],te=.95,rt=.5,ra=.34,dr=.16,d=[.5,.9,1,.7,.35])
nb[2].update(n=130,te=.95,rt=.5,ra=.34,dr=.16,l=[.12,.3]);nb[3].update(b=.6,te=.6)
for g,u in zip(nb,(.90,.20,.08,.88)): g['u']=u
# 眉頭の短く立った毛
s.insert(s.index(nb[3])+1,dict(br[0],n=620,l=[.45,.8],h=1.6,z=1.6,b=.5,rt=.05,te=.6,ra=.3,d=[.8,1,1,.8,.4],gd=[.1,.15,.2,.3,.5],u=0,f=[[[113,152],[114,145],[118,138]],[[122,152],[126,144],[133,133]],[[133,151],[139,142],[148,128.5]],[[146,149],[154,139],[164,125.5]],[[158,146],[167,136],[178,124]]]))
# 口髭・もみあげ：先をほつれさせ、外へ広がる白い細い毛を足す
mu.update(te=.92,ra=.26,gr=.75);mi[1].update(te=.97,rt=.35,ra=.34,gr=.7,l=[.16,.48],d=[.35,.9,1,.85,.4],f=[[[311,166],[315,200],[317,236],[320,262],[322,286]],[[315,172],[323,205],[329,240],[332,274],[334,307]],[[322,180],[333,211],[340,242],[343,272],[343,310]],[[332,190],[344,216],[351,240],[354,264],[354,296]],[[344,198],[356,218],[363,234],[366,248],[366,264]]]);mi[0].update(ra=.24,te=.85)
W=dict(w=.00012,z=4.5,c=2,tb=.05,gr=.9,rt=.1,te=.5,ra=.55,dr=.2,g=[.6,1.1],b=1.7,l=[.4,.95])
im=s.index(mu);s.insert(im+1,dict(mu,n=520,d=[1,1,.6,.5,.8,1,1],gd=[1]*7,f=[[[50,322],[33,346],[12,372]],[[58,318],[43,342],[25,374]],[[74,312],[64,330],[54,354]],[[128,304],[142,326],[154,352]],[[160,316],[178,340],[196,370]],[[176,320],[196,343],[218,373]],[[186,324],[207,345],[232,366]]],**W))
s.insert(s.index(mi[1])+1,dict(mi[1],n=260,d=[1,1,1,1],gd=[1]*4,f=[[[312,190],[312,225],[315,262],[320,298]],[[320,205],[330,245],[335,285],[330,318]],[[334,215],[347,250],[353,285],[350,318]],[[348,210],[364,238],[374,262],[372,288]]],**W))
'''
s=s[:a]+add+s[a:]
s=s.replace("x['jw']=","x['kn']=[243,477,33];x['uR'][-3:]=[[200,165],[211,168.5],[223,172.5]];x['dR'][-3:]=[[200,176.5],[211,174.8],[223,172.5]]\nx['jw']=",1)
s=s.replace("json.dump(K,open('fit/ke.json','w'))","for g in s:\n    if g.get('gd') is None: g.pop('gd',None)\njson.dump(K,open('fit/ke.json','w'))",1)
open('ke49.py','w',encoding='utf-8',newline='\n').write(s)
