// 大谷吉継が松尾山の側へ向けた備え。低い空堀と掻き上げの土、その上の柵、外側の逆茂木。
// 置き場所と形は battle.js の OTANI_WORKS が正本。地形・草・兵の足元は、同じ式 wkH を使う。
// 空堀を巡らせた要害だったことは伝わるが、柵と逆茂木の形は再現上の仮定。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFence, OTANI_TABLE } from './fence.js';

// s は土のむき出し具合。口の所は土橋として残す
export const WORKSGLSL = `
  uniform vec4 uMz,uMw; // (中心 x, z, 外の向き) と (半幅, 弧, 口の間隔, 1で有効)
  float wkH(vec2 p,out float s){ s=0.; if(uMw.w<.5) return 0.; vec2 e=p-uMz.xy; if(dot(e,e)>14400.) return 0.; float a=dot(e,vec2(-uMz.w,uMz.z)),k=dot(e,uMz.zw)+a*a/uMw.y; if(abs(a)>uMw.x+9.||k<-4.||k>10.) return 0.;
    float g=(a-5.4)/uMw.z,m=smoothstep(2.6,4.4,abs(g-floor(g+.5))*uMw.z)*(1.-smoothstep(uMw.x+2.,uMw.x+8.,abs(a))),c=2.*a/uMw.y; k=k/sqrt(1.+c*c)+.16*sin(a*.83)+.10*sin(a*2.1+1.);
    float u=(k-.1)/1.7,d=(k-3.5)/1.75,o=(k-6.1)/1.2; u=max(0.,1.-u*u); d=max(0.,1.-d*d); o=max(0.,1.-o*o); s=m*smoothstep(-1.9,-.6,k)*(1.-smoothstep(5.8,7.2,k)); return m*(.62*u*u-1.10*d*sqrt(d)+.22*o*o); }`;

export function makeWorks({ W, inst, sp, bam, cyl, heightAt, rand }) {
  const O = OTANI_WORKS, { x: ox, z: oz, fx, fz, half: L, arc: C } = O, tx = -fz, tz = fx, rnd = rand(1599), GAP = 45;
  W.TU.uMz.value.set(ox, oz, fx, fz); W.TU.uMw.value.set(L, C, GAP, 1); // 器は材質が掴んでいるので、中の値だけを入れる
  const at = (a, k) => { const y = k - a * a / C; return [ox + fx * y + tx * a, oz + fz * y + tz * a]; }, toGate = (a) => { const g = (a - 5.4) / GAP; return Math.abs(g - Math.round(g)) * GAP; }, turn = (a) => Math.atan2(-tz + fz * 2 * a / C, tx - fx * 2 * a / C);
  // 柵：先を削いだ丸太を立て、横木を縄で結び、竹を斜めに渡す
  const R = Math.PI / 2, post = (x, h, r, c) => [sp(cyl(r, r * 1.12, h, 6), c, x, h / 2 - .35, 0, { kind: 2 }), sp(cyl(.012, r, .26, 6), '#b09a72', x, h - .22, 0, { kind: 2 })];
  const rail = (y, r, c, z) => sp(cyl(r, r, 1.62, 5), c, .75, y, z, { rz: R, kind: 2 }), tie = (x, y) => sp(new THREE.TorusGeometry(.105, .018, 4, 6), '#8a7448', x, y, .05, { ry: R });
  const wall = mergeGeometries([...post(0, 2.45, .078, '#6d5740'), ...post(.75, 2.2, .066, '#7a6348'), rail(.62, .045, '#7b6a49', .10), rail(1.45, .048, '#6f5e40', .10), tie(0, 1.45), tie(.75, 1.45), tie(0, .62), bam(.030, 2.5, '#8f8a60', .38, 1.0, .15, .72), bam(.030, 2.5, '#7f7b54', .40, 1.0, .18, -.70)]);
  // 逆茂木：枝を払って先を尖らせた木を、外へ向けて重ねる
  const spike = []; for (let i = 0; i < 6; i++) { const h = 1.5 + rnd() * .7, tilt = .72 + rnd() * .35, yaw = (rnd() - .5) * 1.1, x = i * .27 + rnd() * .12, c = ['#5a4836', '#66523c', '#4f4031', '#715b41'][i % 4], put = (g) => { g.rotateX(tilt); g.rotateY(yaw); g.translate(x, .02, (rnd() - .5) * .5); return g; };
    spike.push(put(mergeGeometries([sp(cyl(.030, .055, h, 5), c, 0, h / 2, 0, { kind: 2 }), sp(cyl(.004, .030, .26, 5), '#b59f77', 0, h + .13, 0, { kind: 2 }), ...[.45, .68].map((q, j) => sp(cyl(.006, .022, .62, 4), c, (j ? 1 : -1) * .20, h * q + .22, 0, { rz: (j ? -1 : 1) * .75, kind: 2 }))]))); }
  spike.push(sp(cyl(.055, .06, 1.7, 5), '#54432f', .8, .13, 0, { rz: R, kind: 2 })); const abatis = mergeGeometries(spike);
  const pal = [], panels = [], where = [], base = (a, k) => { const [x, z] = at(a, k); return [x, z, turn(a), 1]; }, count = [0, 0];
  for (const [r, k, end] of [[0, 0, L], [1, O.outer, L + 5]]) for (let s = -end; s < end; s += 1.5) { const c = s + .75; if (toGate(c) < (r ? 4.6 : 4.5)) continue; const q = base(s, k); pal.push(q); panels.push([q[0], q[1], heightAt(q[0], q[1])]); where.push([r, count[r]++]); }
  const rowOf = (r) => pal.filter((_, i) => where[i][0] === r), mesh = [inst(wall, rowOf(0), 1), inst(abatis, rowOf(1), 0)], ball = new THREE.Sphere(new THREE.Vector3(ox, heightAt(ox, oz), oz), L + 14);
  for (const m of mesh) { m.boundingSphere = ball; m.frustumCulled = true; }
  const lift = (i) => where[i][0] ? .02 : .50; // 柵は掻き上げの上に立つ
  const F = makeFence({ ix: ox, iz: oz, dx: fx, dz: fz, tx, tz, pal, panels, heightAt, T: THREE, rows: [[0, L], [O.outer, L + 5]], C, gate: 3, reach: 3, sortie: false, table: OTANI_TABLE, span: [-32, 40, -30, 22], lift,
    mesh: { setMatrixAt: (i, m) => mesh[where[i][0]].setMatrixAt(where[i][1], m), instanceMatrix: { set needsUpdate(v) { for (const m of mesh) m.instanceMatrix.needsUpdate = v; } } } });
  F.settle(); W.palisade.push(...panels);
  F.show = (on) => { W.TU.uMw.value.w = on ? 1 : 0; for (const m of mesh) m.visible = on; }; F.tris = [wall, abatis].map((g, r) => g.attributes.position.count / 3 * mesh[r].count);
  return F;
}
/** 笹尾山と大谷の備えを、呼ぶ側には一つの柵として見せる。互いに1.5km離れているので、近い方だけを調べればよい */
export function joinFences(A, B) {
  const pick = (x, z) => Math.abs(x - B.geo[0]) < 330 && Math.abs(z - B.geo[1]) < 330 ? B : A, J = { all: [A, B], on: true };
  for (const k of ['near', 'dist', 'wall', 'via']) J[k] = (x, z, ...o) => pick(x, z)[k](x, z, ...o);
  J.block = (p, x0, z0, R) => pick(x0, z0).block(p, x0, z0, R); J.reset = (std) => { A.reset(std); B.reset(std); }; J.uv = A.uv; J.falling = A.falling; J.dump = A.dump; let shown = true;
  J.step = (cohorts, t, dt, on, eye) => { A.step(cohorts, t, dt, on); B.step(cohorts, t, dt, on); if (on !== shown) B.show(shown = on); J.on = A.on; const N = eye && Math.hypot(eye.x - B.geo[0], eye.z - B.geo[1]) < Math.hypot(eye.x - A.geo[0], eye.z - A.geo[1]) ? B : A; J.geo = N.geo; J.bits = N.bits; J.rows = N.rows; J.par = N.par; J.span = N.span; };
  return J;
}
