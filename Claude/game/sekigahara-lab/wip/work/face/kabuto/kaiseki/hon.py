# 本編のシェーダーの台（n3 の写し）へ：兜の差分、肖像全体の画角、体の向き
import re,json,shutil,subprocess,sys
R='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/';F=R+'face/n3/site/';W=R+'kai/w_kabuto/n3/site/'
import glob,os
for f in glob.glob(F+'js/*.js'):shutil.copy(f,W+'js/')
shutil.copy(R+'kai/w_kabuto/mune.json',W+'mune.json');print(subprocess.run([sys.executable,R+'kai/w_kabuto/p212.py',W],capture_output=True,text=True))
s=open(F+'hikari.html',encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
rep("k.fov=2*Math.atan(279/(sc*D1))/q;k.setViewOffset(w,h,(240-tx)*u,(279-ty)*u,w,h);","if(s.por){const C=378.7/480,v=h/900;k.fov=2*Math.atan(450/C/(sc*D1))/q;k.setViewOffset(w,h,(360-tx*C-155.2)*v,(450-ty*C-170)*v,w,h);}else{k.fov=2*Math.atan(279/(sc*D1))/q;k.setViewOffset(w,h,(240-tx)*u,(279-ty)*u,w,h);}")
rep("const H=await loadHeads(),","globalThis.__AWASE=!/game/.test(location.search);{const h=location.search.match(/ht=(-?[\\d.]+),(-?[\\d.]+)/);if(h)globalThis.__HT=[+h[1],+h[2]];}const MU=await(await fetch('mune.json')).json(),H=await loadHeads(),")
rep("const n=g.attributes.position.count;for(const k of['m4','m5'])","const n=g.attributes.position.count;const HT=globalThis.__HT;if(globalThis.__AWASE||HT){const v=globalThis.__AWASE?MU:{pi:-HT[1],yw:-HT[0],ro:0,s:1,...(()=>{const e=new THREE.Euler(-HT[1]*Math.PI/180,-HT[0]*Math.PI/180,0,'YXZ'),c=new V3(0,-.075,-.02),d=c.clone().sub(c.clone().applyEuler(e));return{tx:d.x*1000,ty:d.y*1000,tz:d.z*1000};})()},q=Math.PI/180,E=new THREE.Euler(v.pi*q,v.yw*q,v.ro*q,'YXZ'),M=new THREE.Matrix4().makeRotationFromEuler(E).scale(new V3(v.s,v.s,v.s)).setPosition(v.tx/1000,1.5+v.ty/1000,v.tz/1000),p=g.attributes.position,N=g.attributes.normal,b=g.attributes.bn,V=new V3(),O=new V3(),Q=new V3();for(let i=0;i<n;i++){const w=b.getZ(i),hw=(b.getX(i)===2?1-w:0)+(b.getY(i)===2?w:0);if(hw>.999)continue;O.fromBufferAttribute(p,i);V.set(O.x,O.y-1.5,O.z).applyMatrix4(M).lerp(O,hw);p.setXYZ(i,V.x,V.y,V.z);O.fromBufferAttribute(N,i);Q.copy(O).applyEuler(E).lerp(O,hw).normalize();N.setXYZ(i,Q.x,Q.y,Q.z);}}for(const k of['m4','m5'])")
rep("(-.36,.36,.36,-.36,.1,3.1)","(-.44,.44,.44,-.44,.1,3.1)")
open(W+'hikari.html','w',encoding='utf-8').write(s)
import numpy as np
sp=json.load(open(R+'face/kiroku/sakon/23_ke_kage/spec.json'));sp[0]['por']=1;json.dump(sp,open(R+'kai/w_kabuto/spec.json','w'))
