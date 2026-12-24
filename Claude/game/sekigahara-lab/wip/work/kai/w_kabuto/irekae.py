# 元の兜 → 今の兜を、部品ごとに入れ替えて描く台：n3/site/irekae.html。window.show([{…, stage:0〜7}])
import shutil,os,glob
R='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/';W=R+'kai/w_kabuto/n3/site/';O=R+'face/n3/site/js/'
for d in('js_a','js_b'):os.makedirs(W+d,exist_ok=True)
for f in glob.glob(O+'*.js'):shutil.copy(f,W+'js_a/')
for f in glob.glob(W+'js/*.js'):shutil.copy(f,W+'js_b/')
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(p,a,s.count(a));s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
P='globalThis.__pt = ';com=[("g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('a0', new","g.userData.pt = globalThis.__pt ?? 0; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('a0', new"),
 ("const o = mergeGeometries(all);","globalThis.__pid = all.map((g) => [g.attributes.position.count, g.userData.part ? ({ 1: 2, 2: 2, 3: 1, 4: 3, 8: 3, 9: 3, 5: 4, 6: 5, 7: 5 })[g.userData.part] : g.userData.pt ?? 0]); const o = mergeGeometries(all);"),
 ("  kabuto(hs, w, hi); for (const g of hs)","  "+P+"2; kabuto(hs, w, hi); "+P+"0; for (const g of hs)"),(" collar(F, w, hi); coat("," "+P+"6; collar(F, w, hi); "+P+"0; coat("),("yoroi(F, w, TOOL); }",P+"7; yoroi(F, w, TOOL); "+P+"0; }")]
ed(W+'js_a/lords.js',com+[("  // 眉庇\n","  "+P+"1;\n"),("  // 錣：裾の開いた五段","  "+P+"3; // 錣：裾の開いた五段"),("  // 吹返：錣の前の端を外へ","  "+P+"4; // 吹返：錣の前の端を外へ"),("  for (const m of h.mae ?? [])","  "+P+"5; for (const m of h.mae ?? [])"),("  if (h.top) {","  "+P+"2; if (h.top) {")]);ed(W+'js_b/lords.js',com)
s=open(W+'hikari.html',encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
rep("import * as LD from './js/lords.js';","import * as LA from './js_a/lords.js';import * as LD from './js_b/lords.js';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';")
rep("const g0=LD.lordKit(id,H,true,saihai),g=new THREE.BufferGeometry();","const gA=LA.lordKit(id,H,true,saihai),pA=__pid,gB=LD.lordKit(id,H,true,saihai),pB=__pid,g0=mergeGeometries([gA,gB]),vp=[];for(const[P,o]of[[pA,0],[pB,8]])for(const[n,p]of P)for(let i=0;i<n;i++)vp.push(p+o);const g=new THREE.BufferGeometry();")
rep("return kits[id]={s,m,t:LD.traits(id,{})};","const ix=[...Array(8)].map((_,st)=>{const q=g0.index.array,o=[];for(let i=0;i<q.length;i+=3){const p=vp[q[i]],nw=p>7,k=p&7;if(k===0?nw:nw?k<=st:k>st)o.push(q[i],q[i+1],q[i+2]);}return new THREE.BufferAttribute(new Uint32Array(o),1);});return kits[id]={s,m,ix,t:LD.traits(id,{})};")
rep("const K=kit(s.id),k=camOf(s,w,h);","const K=kit(s.id),k=camOf(s,w,h);K.m.geometry.setIndex(K.ix[s.stage??7]);")
open(W+'irekae.html','w',encoding='utf-8').write(s)
