# p232：兵と馬の段（LOD）。①中間の段を細かい段から辺つぶしで自動で作る（lodq.js） ②切り替えを画面上の誤差 px で決める ③影の段は影マップの一画素の大きさで決める。T.lodq=false で元の選び方、'shadow' で影だけ、'body' で本体だけ
import sys,shutil,os; sys.path.insert(0,sys.argv[1]); from ed import *
shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lod/lodq.js'),'site/js/lodq.js')
t=J('troops')
t.R("import { furGeo, hairGeo } from './horselod.js';","import { furGeo, hairGeo } from './horselod.js';\nimport { lodOf } from './lodq.js';")
t.R("  // 寄り専用の段：近くにいる者だけを一人ずつ選んで差し替える\n","""  // 中間の段。a=3000（輪郭のずれ 95%点 4mm 以下） c=600（28mm 以下）。馬の c=1800（36mm）は影だけに使う。LOD1 は同じ枚数のまま、ずれの小さい形に替える（20→8mm）
  const LQ = {}; T.lodq = true; for (const t of [0, 1, 2, 3, 5, 4]) { const [g0, g1] = GEO[t], n1 = g1.attributes.position.count / 3, add = (k, tri, l) => { const g = lodOf(g0, g1, tri), q = new THREE.InstancedBufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); weld(q); const m = new THREE.Mesh(q, mats[l]); m.frustumCulled = false; m.userData.shMax = 2; scene.add(m); LQ[t + k] = meshes.length; meshes.push({ m, t, l, buf: {} }); }; if (t === 4) add('c', 1800, 1); else { add('a', 3000, 0); add('b', n1, 1); add('c', 600, 1); } }
  // 誤差 mm（95%点）→ 段。影は、ずれが影マップの一画素に収まる段。手作りの LOD2 は影の面積が 11% 減って薄く見えるので、一画素が 16cm より粗い時だけ使う。一画素 28mm 以下の近い影は元の LOD1 のまま（形を替えると、寄りの兵に落ちる影の縁が動いて照りが漏れた。v2 の失敗）
  const lq = (t, l, sh, d, foc) => { if (!T.lodq || LQ[t + 'c'] === undefined) return -1; if (sh >= 0) { if (l !== 1 || T.lodq === 'body') return -1; const tx = U.uShInfo.value[sh].x; return tx > .16 ? t * 4 + 2 : tx > (t === 4 ? .036 : .028) ? LQ[t + 'c'] : -1; } const px = 1 / foc; if (t === 4 || T.lodq === 'shadow') return -1; if (l === 0) return d * px > .004 / 1 && d > 15 ? LQ[t + 'a'] : -1; if (l === 1) return d * px > .028 ? LQ[t + 'c'] : LQ[t + 'b']; return -1; }; let dn = 0;
  // 寄り専用の段：近くにいる者だけを一人ずつ選んで差し替える
""")
t.R("    const put = (ty, l, s, n) => putM(ty * 4 + l, s, n),","    const foc = (eng.b?.h ?? 1080) / 2 / Math.tan((cam.fov ?? 38) * Math.PI / 360); dn = 0;\n    const put = (ty, l, s, n) => { const q = lq(ty, l, sh, dn, foc); putM(q < 0 ? ty * 4 + l : q, s, n); },")
t.R("/ (p.t === 4 ? 1.3 : 1); let l = d < A[0] * 1.35","/ (p.t === 4 ? 1.3 : 1); dn = d; let l = d < A[0] * 1.35")
t.R("const d = Math.max(0, sp.center.distanceTo(e) - 14); let l = d < A[0]","const d = Math.max(0, sp.center.distanceTo(e) - 14); dn = d; let l = d < A[0]")
t.R("for (const { g, parts } of cohorts) { const sg = T.agents?.stage;","for (const { g, parts } of cohorts) { dn = 0; const sg = T.agents?.stage;")
t.R("    for (const q of T.leads) { sp.center.set(","    for (const q of T.leads) { dn = 0; sp.center.set(")
t.save()
