import json
J=[]
for i in range(3):
  for R,H in ((60,14),(45,22)):
    J.append({"n":f"y{i}_{R}","t":"8:54:00","sec":1.2,"gap":.4,"js":"const g=window.__g,T=g.troops;g.play.autoCam=false;g.play.speed=1;T.update(window.__sim(),0,1,()=>[0,0]);const F=T.firing(),Y=F.filter(c=>c.role==='yumi').map(c=>{let b=null;for(const q of window.__sim().cohorts){if(!q.n||(q.company.unit.group??q.company.unit).side===(c.company.unit.group??c.company.unit).side)continue;const d=Math.hypot(q.x-c.x,q.z-c.z);if(!b||d<b.d)b={d,q}}return{c,...b}}).sort((a,b)=>a.d-b.d),y=Y[%d*3];if(!y)return Y.length;const ex=(y.q.x-y.c.x)/y.d,ez=(y.q.z-y.c.z)/y.d,cx=(y.c.x+y.q.x)/2,cz=(y.c.z+y.q.z)/2,h=g.heightAt(cx,cz);const px=cx+ez*%d,pz=cz-ex*%d;g.camera.position.set(px,g.heightAt(px,pz)+%d,pz);g.controls.target.set(cx,h+5,cz);g.camera.lookAt(g.controls.target);g.eng.fresh=1;return [F.filter(c=>c.role==='teppo').length,Y.length,Y.slice(0,12).map(q=>[q.c.company.unit.id,Math.round(q.d),Math.round(q.c.x),Math.round(q.c.z)].join()).join(' ')]"%(i,R,R,H)})
json.dump(J,open('jobs_y.json','w'))
