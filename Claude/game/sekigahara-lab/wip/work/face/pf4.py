p='fit/fit.mjs';s=open(p,encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]);s=s.replace(a,b)
R("function brows(M, p0, c) { const S = [M.bL, M.bR].map((B, s) => B.map(","const five = (B) => Array.from({ length: 5 }, (_, i) => { const u = i / 4 * (B.length - 1), j = Math.min(B.length - 2, Math.floor(u)), f = u - j; return B[j].map((v, k) => v + (B[j + 1][k] - v) * f); });\nfunction brows(M, p0, c) { const S = [M.bL, M.bR].map((B, s) => five(B).map(")
R("Math.min(7, Math.abs","Math.min(5.5, Math.abs")
open(p,'w',encoding='utf-8').write(s)
for n in('n1','n2'):
    q=f'{n}/site/facelab.html';s=open(q,encoding='utf-8').read()
    R("k.lookAt(...A);","k.lookAt(...A);if(s.cam){const [ya,pt,ro,sc2,tx,ty]=s.cam,q=Math.PI/180,D1=1.5,V=[0,1.50,.05],u=h/558;k.near=.3;k.position.set(V[0]+Math.sin(ya*q)*Math.cos(pt*q)*D1,V[1]+Math.sin(pt*q)*D1,V[2]+Math.cos(ya*q)*Math.cos(pt*q)*D1);k.lookAt(...V);k.rotateZ(ro*q);k.fov=2*Math.atan(279/(sc2*D1))/q;k.setViewOffset(w,h,(240-tx)*u,(279-ty)*u,w,h);k.updateProjectionMatrix();}")
    open(q,'w',encoding='utf-8').write(s)
