# 試し専用：兵の頂点計算の内訳を測るための切り替え uDbg（0 そのまま、1 骨と揺れを計算しない、2 前のコマの分だけ計算しない、3 兵を一人も描かない）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
t=J('troops')
t.R("vec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ int b0=","uniform int uDbg;\nvec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ if(uDbg==1){ n2=nr; return v; } int b0=")
t.R("vu=vec2(0); vk=vec4(0); vfc=vcc=vm=vec3(0); if(p1.x<=0.) return;","vu=vec2(0); vk=vec4(0); vfc=vcc=vm=vec3(0); if(p1.x<=0.||uDbg==3) return;")
t.R("if(q1.x>0.&&distance(q0.xz,p0.xz)<4.","if(uDbg!=2&&q1.x>0.&&distance(q0.xz,p0.xz)<4.")
t.R("  const TU = { ...W.TU, ...SHARED,","  const TU = { uDbg: { value: 0 }, ...W.TU, ...SHARED,")
t.save()
