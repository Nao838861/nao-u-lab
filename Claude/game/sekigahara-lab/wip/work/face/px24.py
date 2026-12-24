import json
A=json.load(open('fit/kata.json'));q=A['sakon'];w=q['wx']
w[19]=[[[194,160.5],[206,164],[216,167.5],[226,171],[235,174],[247,174.5],[260,172]],1.0,1.3,.95]
w[3]=[[[228,169.5],[238,165.5],[252,160]],.9,.9,.45]
w[4]=[[[148.5,183],[150.5,174],[155,166]],1.3,.5,.85]
q['ec'][1]=[181,171]
json.dump(A,open('fit/kata.json','w'))
p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
for a,b in (("lid: 0, ul: .85","lid: 0, sn: 1, ul: .85"),
 ("[q0 * .92, [r * .34, g * .30, b * .30]], [q0, [.020, .014, .012]]","[q0 * .92, k.sn ? [r * .55, g * .5, b * .5] : [r * .34, g * .30, b * .30]], [q0, k.sn ? [r * .5, g * .5, b * .55] : [.020, .014, .012]]"),
 ("c[v * 3 + d] = col[d] * f; bn","c[v * 3 + d] = i > 6 && k.sn ? col[d] + ([.13, .045, .028][d] - col[d]) * k.sn * st(.22, .55, -s * (F[0] * cw + U[0] * cu + V[0] * cv)) : col[d] * f; bn")):
    assert s.count(a)==1,a;s=s.replace(a,b)
open(p,'w',encoding='utf-8',newline='\n').write(s)
K=json.load(open('fit/ke.json'));br=[g for g in K['sakon'] if g['s']=='br']
br[0].update(te=.6,ra=.09);br[1].update(gd=[.75,.55,.6,1],te=.65,rt=.35,g=[.05,.6],b=.85)
json.dump(K,open('fit/ke.json','w'))
