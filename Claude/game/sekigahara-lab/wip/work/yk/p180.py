# 大谷吉継の備え（空堀・柵・逆茂木）と、そこへ寄せる小早川勢の見せ方。写しの根で python p180.py <scratchpad>
# 前提：p171 が当たっていること（大谷が向き直って前進する動き）。p170 とは順番を問わない
import sys, io, shutil, os, json, re
S=sys.argv[1]; sys.path.insert(0,S); P=S+'/p180_files'
from ed import *
rd=lambda p: io.open(p,encoding='utf-8',newline='').read()
# ───── battle.js：見せ方の層
b=J('battle'); assert "when('otani_turn'" in b.t,'先に p171 を当てる（大谷が備えまで前進する動きが前提）'; NL='\r\n' if '\r\n' in b.t else '\n'; b.t=b.t.replace('\r\n','\n')
b.R("// 部隊シミュレーション層（描画から独立。Node でもそのまま動く）",rd(P+'/standoff.js').replace('\r\n','\n')+"// 部隊シミュレーション層（描画から独立。Node でもそのまま動く）")
b.R("  const dt = SIM_DT;\n  S.t += dt;\n  brain(S);","  const dt = SIM_DT;\n  Standoff.begin(S);\n  S.t += dt;\n  brain(S);")
b.R("  for (const group of S.groups) updateGroup(S, group);\n}\n\n// 初期位置","  for (const group of S.groups) updateGroup(S, group);\n  Standoff.end(S, dt);\n}\n\n// 初期位置")
b.R("松尾山から下ってきた小早川勢を、吉継の備えが迎え撃つ。押し合ううち、小早川の先手が来た道を下がり始めた。大谷勢は数にまさる相手をたびたび押し返したと伝わる。","寝返りを読んでいたのか、吉継の陣は松尾山の側にも空堀を巡らせていたという。備えを頼みに撃ちすくめ、打って出ると、小早川の先手が下がり始めた。数にまさる相手を、たびたび押し返したと伝わる。")
b.t=b.t.replace('\n',NL); b.save(); shutil.copy(P+'/js/works.js','site/js/works.js')
# ───── fence.js：柵の式を、二か所目にも使えるようにする（笹尾山の値は元のまま）
f=J('fence'); h,g=f.t.split('// 姿勢シェーダー用。')
def Q(a,b,n=1):
    global h; assert h.count(a)==n,(h.count(a),a[:90]); h=h.replace(a,b)
Q("export function makeFence({ ix, iz, dx, dz, tx, tz, pal, mesh, panels, heightAt, T }) {","// 大谷の備え。1列目が柵、2列目が逆茂木\nexport const OTANI_TABLE = /*TABLE2*/[[],[]]/*END2*/;\n// gate：何か所おきに口を置くか。reach：東軍の組がどこまで寄ると破れるか。sortie：西軍が越えても破れるか。span：姿勢の計算で調べる前後の範囲。lift：板ごとの土台の高さ\nexport function makeFence({ ix, iz, dx, dz, tx, tz, pal, mesh, panels, heightAt, T, rows = ROWS, C = 900, gate = 6, reach = 11, sortie = true, table = TABLE, span = [-10, 160, 10, 130], lift = () => 0 }) {\n  const LM = Math.max(rows[0][1], rows[1][1]), isGate = (j) => ((j % gate) + gate) % gate === 0, mid = (j, r) => 5 + STEP * j + (isGate(j) ? .4 : (frac((j * 7 + r * 3 + 200) * .618) - .5) * 5);")
Q("F.geo = [ix, iz, dx, dz];","F.geo = [ix, iz, dx, dz]; F.rows = [...rows[0], ...rows[1]]; F.par = [C, gate, LM + 30, LM + 4]; F.span = span;")
body=h.index("  const A = (x, z)"); head,h=h[:body],h[body:]
h=h.replace('ROWS[','rows[').replace('/ 900','/ C').replace('TABLE[r]','table[r]')
Q("abs(a) > 210 + R","abs(a) > LM + R"); Q("if (abs(a1) > 214) return false;","if (abs(a1) > LM + 4) return false;"); Q("if (abs(a) > 222) continue;","if (abs(a) > LM + 12) continue;")
Q("(u.side === 'E' ? abs(k) < 11 : s0 !== undefined","(u.side === 'E' ? abs(k) < reach : sortie && s0 !== undefined")
Q("P.set(x, heightAt(x, z) + (e ? 0 : .10) * k, z);","P.set(x, heightAt(x, z) + lift(i) + (e ? 0 : .10) * k, z);")
Q("  F.falling = falling; return F;","  F.falling = falling; F.settle = () => { pal.forEach((_, i) => pose(i, down[i] ? 1 : 0)); mesh.instanceMatrix.needsUpdate = true; }; return F;")
h=head+h
def G(a,b,n=1):
    global g; assert g.count(a)==n,(g.count(a),a[:90]); g=g.replace(a,b)
G("uniform vec4 uFn; uniform ivec2 uFnB; const vec2 FNR[2]=vec2[2](vec2(70.,170.),vec2(120.,210.));","uniform vec4 uFn,uFnR,uFnP,uFnS; uniform ivec2 uFnB; /* 列の位置と半幅、(弧, 口の間隔, 調べる横幅, 止める横幅)、調べる前後 */ vec2 fnr(int r){ return r==0?uFnR.xy:uFnR.zw; } bool fnG(int j){ int n=int(uFnP.y); return j%n==0; }")
G("(j%6==0?.4:","(fnG(j)?.4:"); G("if(j%6==0) return 4.8;","if(fnG(j)) return 4.8;")
G("abs(a.x)>240.||a.y<-10.||a.y>160.","abs(a.x)>uFnP.z||a.y<uFnS.x||a.y>uFnS.y"); G("abs(b.x)>214.||b.y<10.||b.y>130.","abs(b.x)>uFnP.w||b.y<uFnS.z||b.y>uFnS.w")
g=g.replace('FNR[r]','fnr(r)').replace('/900.','/uFnP.x')
f.t=h+'// 姿勢シェーダー用。'+g; f.save()
# ───── troops.js：柵の値を渡す所と、備えの組を控えの押し下げから外す所だけ
t=J('troops')
t.R("uFn: { value: new THREE.Vector4() },","uFn: { value: new THREE.Vector4() }, uFnR: { value: new THREE.Vector4() }, uFnP: { value: new THREE.Vector4(900, 6, 0, 0) }, uFnS: { value: new THREE.Vector4() },")
t.R("u.uFn.value.set(...Q.geo);","u.uFn.value.set(...Q.geo); u.uFnR.value.set(...Q.rows); u.uFnP.value.set(...Q.par); u.uFnS.value.set(...Q.span);")
t.R("for (const g of C2) { if (!g.n || g.phase === 'contact' || pairOf.has(g.id)","for (const g of C2) { if (!g.n || g.post || g.phase === 'contact' || pairOf.has(g.id)")
t.save()
# ───── main.js
m=J('main')
m.R("  stepSim(SIM, BRAIN);\n" if "  stepSim(SIM, BRAIN);\n" in m.t else "  stepSim(SIM, BRAIN);\r\n",("  SIM.beat = play.seeking ? null : SHARED.uAnim.value; // 寄せ引きの歩みは画面の時計で進める\n  stepSim(SIM, BRAIN);\n" if "  stepSim(SIM, BRAIN);\n" in m.t else "  SIM.beat = play.seeking ? null : SHARED.uAnim.value; // 寄せ引きの歩みは画面の時計で進める\r\n  stepSim(SIM, BRAIN);\r\n"))
m.R("rout.vx * age : g.x;","rout.vx * age : (g.calc ?? g).x; // 計算の途中なので、描く位置は calc の側にある"); m.R("rout.vz * age : g.z;","rout.vz * age : (g.calc ?? g).z;")
m.R("      puff(group.x, group.z, SIM.t);\n    }\n  }\n  if (SIM.flags.cannon" if "\r\n" not in m.t else "      puff(group.x, group.z, SIM.t);\r\n    }\r\n  }\r\n  if (SIM.flags.cannon",("      if (group.role !== 'yumi') puff(group.x, group.z, SIM.t);\n    }\n  }\n  if (SIM.flags.cannon" if "\r\n" not in m.t else "      if (group.role !== 'yumi') puff(group.x, group.z, SIM.t);\r\n    }\r\n  }\r\n  if (SIM.flags.cannon"))
m.R("const spread=u.routView?1:","const spread=u.routView?1:g.ease!==undefined?g.ease:")
m.R("world.fence.step(SIM.cohorts, play.gameT, dt * slowK, !pv && !cine);","world.fence.step(SIM.cohorts, play.gameT, dt * slowK, !pv && !cine, camera.position);")
if os.path.exists(P+'/list.json'):
    m.t,n=re.subn(r"^const replayFiles=\[.*?\];",lambda _:"const replayFiles="+rd(P+'/list.json')+";",m.t,count=1,flags=re.M); assert n==1
m.save()
# ───── world.js：備えを置き、地形・草・足元に同じ式を渡す
w=J('world')
w.R("import { makeFence } from './fence.js';","import { makeFence } from './fence.js';\nimport { WORKSGLSL, makeWorks, joinFences } from './works.js';")
w.R("  float relief(vec2 p){ vec2 uv=mapUV(p);","  ${WORKSGLSL}\n  float relief(vec2 p){ float bare,wk=wkH(p,bare); vec2 uv=mapUV(p);")
w.R("return .34*smoothstep(1.25,.35,l)-1.15*smoothstep(1.6,-1.2,w); }","return .34*smoothstep(1.25,.35,l)-1.15*smoothstep(1.6,-1.2,w)+wk; }")
w.R("tClear: { value: null } };","tClear: { value: null }, uMz: { value: new THREE.Vector4() }, uMw: { value: new THREE.Vector4() } };")
w.R("    pud=max(pud,paddy*.9); alb*=1.-wet*.38;","""    if(uMw.w>.5){ float s,s2,h=wkH(p,s); if(s>0.){ float e=max(.14,fp*.6); vec2 q=vec2(wkH(p+vec2(e,0),s2)-h,wkH(p+vec2(0,e),s2)-h)/e; float n=fine.g*.6+micro.r*.4; float t2=tn(p/2.7)*.6+tn(p/.9)*.4; s*=smoothstep(.22,.62,s+(n-.5)*.5+(t2-.5)*.9); N=normalize(N-vec3(q.x,0.,q.y)*s*(1.-smoothstep(.9,3.5,fp))); alb=mix(alb,mix(vec3(.150,.104,.062),vec3(.062,.045,.031),smoothstep(.10,-.70,h))*(.5+.6*n+.5*t2),s*.95); pud*=1.-s; paddy*=1.-s; } } // 空堀と掻き上げの土
    pud=max(pud,paddy*.9); alb*=1.-wet*.38;""")
w.R("if(w<.7||cov.r<.05) return; float fld","if(w<.7||cov.r<.05) return; { float bare; wkH(p,bare); if(bare>.30&&h2.y>.10) return; } float fld")
w.R("W.fence = makeFence({ ix, iz, dx, dz, tx, tz, pal, mesh: inst(mergeGeometries(by), pal, 1), panels: W.palisade, heightAt, T: THREE }); };","W.fence = joinFences(makeFence({ ix, iz, dx, dz, tx, tz, pal, mesh: inst(mergeGeometries(by), pal, 1), panels: [...W.palisade], heightAt, T: THREE }), makeWorks({ W, inst, sp, bam, cyl, heightAt, rand })); };")
w.save()
# ───── tests/fence_bake.mjs：二つの柵の表を続けて焼く
if os.path.exists('tests/fence_bake.mjs'):
    k=F('tests/fence_bake.mjs')
    k.R("const put = (v) => fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\\/\\*TABLE\\*\\/.*?\\/\\*END\\*\\//s, `/*TABLE*/${JSON.stringify(v)}/*END*/`)); put([[], []]);","const put = (v) => fs.writeFileSync(file, ['', '2'].reduce((s, n, i) => s.replace(new RegExp(`/\\\\*TABLE${n}\\\\*/.*?/\\\\*END${n}\\\\*/`, 's'), () => `/*TABLE${n}*/${JSON.stringify(v.slice(i * 2, i * 2 + 2))}/*END${n}*/`), fs.readFileSync(file, 'utf8'))); put([[], [], [], []]); // 笹尾山と大谷の備え")
    k.R("M = window.__M ??= [new Map(), new Map()];","M = window.__M ??= [0, 0, 0, 0].map(() => new Map());")
    k.R("F.dump().forEach((l, r)","F.all.flatMap((q) => q.dump()).forEach((l, r)"); k.save()
if os.path.exists(P+'/otani_table.json'):
    k=F('site/js/fence.js'); k.R("/*TABLE2*/[[],[]]/*END2*/","/*TABLE2*/"+rd(P+'/otani_table.json')+"/*END2*/"); k.save()
if os.path.isdir(P+'/replay'):
    os.makedirs('site/data/replay',exist_ok=True)
    for n in os.listdir(P+'/replay'):
        if n.endswith('.js'): shutil.copy(P+'/replay/'+n,'site/data/replay/'+n)
print('p180 済')
