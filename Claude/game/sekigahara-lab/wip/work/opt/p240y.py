# 試し専用：p240 の積み上げの係数を外から変えられるようにする（E.p.taau.u.uTk = [最低の混ぜ量, 近さの効き, 補いの鋭さ, 履歴を切る幅]）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("uIn: T(new THREE.Vector2()), uJit:","uTk: T(new THREE.Vector4(.15, 1.75, 2.3, 1.25)), uIn: T(new THREE.Vector2()), uJit:")
e.R("uniform vec2 uRes,uIn,uJit;","uniform vec4 uTk; uniform vec2 uRes,uIn,uJit;")
e.R("w=exp(-r2*2.3),wo","w=exp(-r2*uTk.z),wo")
e.R("float g=1.25; vec3 lo=m1-m2*g,hi=m1+m2*g; vec3 ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,a=abs(v/ex); float ma=max(a.x,max(a.y,a.z)); if(ma>1.)h=ce+v/ma;\n  float sp=length(mo*uRes),mv=sat(sp/24.),al=mix(uAlpha*(.15+1.75*wn)","float g=uTk.w; vec3 lo=m1-m2*g,hi=m1+m2*g; vec3 ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,a=abs(v/ex); float ma=max(a.x,max(a.y,a.z)); if(ma>1.)h=ce+v/ma;\n  float sp=length(mo*uRes),mv=sat(sp/24.),al=mix(uAlpha*(uTk.x+uTk.y*wn)")
e.R("uDK: { value: 1 },","uDK: { value: 1 }, uGK: { value: 0 },")
e.R("uniform float uLodB,uDK;","uniform float uLodB,uDK,uGK;")
e.save()
w=J('world')
w.R("vec3 gr=sign(det)*(hx*r1+hy*r2);","vec3 gr=sign(det)*(hx*r1+hy*r2)*mix(1.,pow(uDK,-uGK),smoothstep(.006,.03,fp));")
w.save()
