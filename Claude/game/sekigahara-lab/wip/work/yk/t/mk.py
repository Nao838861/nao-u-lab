import json,sys
H="document.getElementById('mFree').click();const g=window.__g,P=(a,k,h)=>{const x=-3317+.2421*k-.9703*a,z=159+.9703*k+.2421*a;return [x,g.heightAt(x,z)+h,z]};"
V={ 'far':"window.cam(P(150,-10,75),P(0,45,0),38);",'mid':"window.cam(P(74,-14,13),P(0,24,1),42);",'near':"window.cam(P(16,-13,2.6),P(-6,22,1.2),45);",
 'front':"window.cam(P(40,46,7),P(-6,0,1),40);",'works':"window.cam(P(22,16,3.2),P(0,2,.6),42);",'high':"window.cam(P(190,60,230),P(0,110,0),38);",'flank':"window.cam(P(-60,-70,22),P(-95,0,0),42);",'works2':"window.cam(P(62,-12,4),P(20,6,.4),42);"}
out=[];spec=sys.argv[2:]
for s in spec:
    t,vs=s.split('=')
    for i,v in enumerate(vs.split(',')): out.append({**({'t':t} if i==0 else {}),'name':t.replace(':','')+'_'+v,'js':H+V[v]+'return [g.play.gameT|0]','steps':60 if i==0 else 30,'draw':6})
json.dump(out,open(sys.argv[1],'w'))
