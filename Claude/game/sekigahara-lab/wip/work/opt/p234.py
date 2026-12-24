# p234：影だけに使う粗い段（p232 から独立）。影マップの一画素が 28mm より粗い時、人は600枚・馬は1800枚の段で影を描く。本体の形は変えない。T.lodsh=false で切。p232 とは同時に当てない
import sys,shutil,os; sys.path.insert(0,sys.argv[1]); from ed import *
shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lod/lodq.js'),'site/js/lodq.js')
t=J('troops')
t.R("import { furGeo, hairGeo } from './horselod.js';","import { furGeo, hairGeo } from './horselod.js';\nimport { lodOf } from './lodq.js';")
t.R("  // 寄り専用の段：近くにいる者だけを一人ずつ選んで差し替える\n","""  // 影だけに使う段（人 600枚・ずれ95%点28mm以下、馬 1800枚・36mm）。旗・槍・刀は手作りの LOD1 のまま
  const LQ = {}; T.lodsh = true; for (const t of [0, 1, 2, 3, 5, 4]) { const [g0, g1] = GEO[t], g = lodOf(g0, g1, t === 4 ? 1800 : 600), q = new THREE.InstancedBufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); weld(q); const m = new THREE.Mesh(q, mats[1]); m.frustumCulled = false; m.userData.shMax = 2; scene.add(m); LQ[t] = meshes.length; meshes.push({ m, t, l: 1, buf: {} }); }
  const shLod = (t, l, sh) => sh >= 0 && l === 1 && T.lodsh && LQ[t] !== undefined && U.uShInfo.value[sh].x > (t === 4 ? .036 : .028) ? LQ[t] : t * 4 + l;
  // 寄り専用の段：近くにいる者だけを一人ずつ選んで差し替える\n","""  // 中間の段。a=3000（輪郭のずれ 95%点 4mm 以下） c=600（28mm 以下）。馬の c=1800（36mm）は影だけに使う。LOD1 は同じ枚数のまま、ずれの小さい形に替える（20→8mm）
  const LQ = {}; T.lodq = true; for (const t of [0, 1, 2, 3, 5, 4]) { const [g0, g1] = GEO[t], n1 = g1.attributes.position.count / 3, add = (k, tri, l) => { const g = lodOf(g0, g1, tri), q = new THREE.InstancedBufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); weld(q); const m = new THREE.Mesh(q, mats[l]); m.frustumCulled = false; m.userData.shMax = 2; scene.add(m); LQ[t + k] = meshes.length; meshes.push({ m, t, l, buf: {} }); }; if (t === 4) add('c', 1800, 1); else { add('a', 3000, 0); add('b', n1, 1); add('c', 600, 1); } }
  // 誤差 mm（95%点）→ 段。影は、ずれが影マップの一画素に収まる段。手作りの LOD2 は影の面積が 11% 減って薄く見えるので、一画素が 16cm より粗い時だけ使う。一画素 28mm 以下の近い影は元の LOD1 のまま（形を替えると、寄りの兵に落ちる影の縁が動いて照りが漏れた。v2 の失敗）
  const lq = (t, l, sh, d, foc) => { if (!T.lodq || LQ[t + 'c'] === undefined) return -1; if (sh >= 0) { if (l !== 1) return -1; const tx = U.uShInfo.value[sh].x; return tx > .16 ? t * 4 + 2 : tx > (t === 4 ? .036 : .028) ? LQ[t + 'c'] : -1; } const px = 1 / foc; if (t === 4) return -1; if (l === 0) return d * px > .004 / 1 && d > 15 ? LQ[t + 'a'] : -1; if (l === 1) return d * px > .028 ? LQ[t + 'c'] : LQ[t + 'b']; return -1; }; let dn = 0;
  // 寄り専用の段：近くにいる者だけを一人ずつ選んで差し替える
""")
t.R("    const put = (ty, l, s, n) => putM(ty * 4 + l, s, n),","    const put = (ty, l, s, n) => putM(shLod(ty, l, sh), s, n),")
t.save()
