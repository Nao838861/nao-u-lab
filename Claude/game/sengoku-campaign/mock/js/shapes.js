// 建物・兵・旗の形状部品。城下町試作（../../../sengoku_town/js/town.js）の作りを引き継ぐ。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { mergeGeometries };
export function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const clamp = THREE.MathUtils.clamp;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 頂点色と、インスタンス色をどれだけ受けるか(tint)を持つ部品
export function part(g, color, tint, x, y, z, rx = 0, ry = 0, rz = 0, extra) {
  g = g.index ? g.toNonIndexed() : g.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), t = new Float32Array(n), limb = new Float32Array(n);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; t[i] = tint; limb[i] = extra || 0; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(t, 1));
  g.setAttribute('limb', new THREE.BufferAttribute(limb, 1));
  return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// 切妻（棟は x 方向）
export function gable(w, h, d) {
  const g = new THREE.BufferGeometry(), x = w / 2, z = d / 2;
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0,
    x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0,
    -x, 0, -z, -x, 0, z, -x, h, 0, x, 0, z, x, 0, -z, x, h, 0,
    -x, 0, z, -x, 0, -z, x, 0, -z, -x, 0, z, x, 0, -z, x, 0, z,
  ], 3));
  g.computeVertexNormals();
  return g;
}
// 寄棟（r は棟の半分の長さ、0 なら方形）
export function hip(w, h, d, r) {
  const g = new THREE.BufferGeometry(), x = w / 2, z = d / 2;
  const A = [-x, 0, z], B = [x, 0, z], C = [x, 0, -z], D = [-x, 0, -z], R1 = [-r, h, 0], R2 = [r, h, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    ...A, ...B, ...R2, ...A, ...R2, ...R1,
    ...C, ...D, ...R1, ...C, ...R1, ...R2,
    ...B, ...C, ...R2, ...D, ...A, ...R1,
    ...A, ...D, ...C, ...A, ...C, ...B,
  ], 3));
  g.computeVertexNormals();
  return g;
}
// 台形断面の土塁・石垣（長さ方向 x、底を y=0）
export function taper(len, h, tb, tt) {
  const g = box(len, h, tb);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) p.setZ(i, p.getZ(i) * tt / tb);
  return g;
}
export function tintMaterial(extraVertex) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float tint;')
      .replace('#include <color_vertex>', `
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tint);
        #endif`);
    if (extraVertex) extraVertex(s);
  };
  return m;
}
export const MAT = tintMaterial();
export const TILE = '#55585d', PLASTER = '#e6dfcd', WOODD = '#4b3a2a', STONE = '#8f8a80', THATCH = '#8a7350', BOARD = '#6e6253';

// 1560年ごろの町家は板葺き・石置き屋根が多い。瓦は寺と城の一部に限る。
// 家の高さの誇張：軒より下（壁）を k 倍、屋根は roofK 倍だけ伸ばす。屋根の勾配が急になりすぎないよう壁で稼ぐ
// base より下（土台・石垣・土塁の上端まで）はそのまま
export function stretchY(geo, eave, k, roofK, base = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setY(i, y <= base ? y : y <= eave ? base + (y - base) * k : base + (eave - base) * k + (y - eave) * roofK);
  }
  geo.computeVertexNormals();
  return geo;
}
export const SHAPES = {
  machiya: mergeGeometries([
    part(box(5.8, 4.6, 10.6), '#b9ab90', 0, 0, 1.6, 0),
    part(box(5.84, 2.4, 0.2), WOODD, 0, 0, 1.2, 5.25),
    part(box(3.4, 0.6, 0.16), '#3a3028', 0, 0, 3.3, 5.32),
    part(gable(6.6, 1.5, 11.8), '#ffffff', 1, 0, 3.9, 0),
    part(box(6.7, 0.28, 0.5), '#3e3a34', 0, 0, 5.4, 0),
    part(box(6.3, 0.14, 1.6), '#5c5246', 0, 0, 2.45, 6.0, 0.36),
    ...[-2, 0, 2].map((x) => part(box(0.5, 0.3, 0.5), '#8c877c', 0, x, 4.55, 2.6, 0.4)),
    ...[-2, 0, 2].map((x) => part(box(0.5, 0.3, 0.5), '#8c877c', 0, x, 4.55, -2.6, -0.4)),
  ]),
  kura: mergeGeometries([
    part(box(4.6, 6.0, 6.4), PLASTER, 0, 0, 2.2, 0),
    part(box(4.7, 1.2, 6.5), '#3a3836', 0, 0, 0.2, 0),
    part(box(1.2, 1.0, 0.2), '#2a2826', 0, 0, 4.0, 3.25),
    part(gable(5.6, 1.6, 7.6), '#2f3134', 0, 0, 5.2, 0, 0, Math.PI / 2),
  ]),
  noka: mergeGeometries([
    part(box(9, 3.4, 6), '#8a7a62', 0, 0, 1.0, 0),
    part(hip(11, 4.8, 8, 2.6), '#ffffff', 1, 0, 2.6, 0),
    part(box(0.8, 0.6, 2.8), '#5a4a36', 0, 0, 7.1, 0),
  ]),
  barn: mergeGeometries([
    part(box(5, 2.8, 4), '#7f6f58', 0, 0, 0.9, 0),
    part(gable(6, 2.4, 5), '#ffffff', 1, 0, 2.3, 0),
  ]),
  buke: (() => {
    const W = '#ded6c2', CAP = '#4a4640', ps = [
      part(box(15, 4.6, 10), '#bfb49c', 0, 0, 1.4, -3),
      part(hip(17, 4.2, 12, 3.2), '#ffffff', 1, 0, 3.8, -3),
      part(box(8, 4.0, 7), '#bfb49c', 0, 6.5, 1.0, 5),
      part(hip(9.6, 3.2, 8.6, 1.2), '#ffffff', 1, 6.5, 3.1, 5),
      part(new THREE.SphereGeometry(2.8, 7, 5), '#3f5f30', 0, -7, 4.6, 7),
      part(new THREE.CylinderGeometry(.3, .35, 3, 5), '#5a4030', 0, -7, 1.5, 7),
    ];
    const wall = (len, x, z, ry) => {
      ps.push(part(box(len, 2.6, 0.6), W, 0, x, 0.6, z, 0, ry));
      ps.push(part(box(len + .4, 0.32, 1.3), CAP, 0, x, 2.0, z, 0, ry));
    };
    wall(26, 0, -12, 0); wall(24, -13, 0, Math.PI / 2); wall(24, 13, 0, Math.PI / 2);
    wall(10.5, -7.75, 12, 0); wall(10.5, 7.75, 12, 0);
    ps.push(part(box(5, 3.4, 1.6), WOODD, 0, 0, 1.0, 12));
    ps.push(part(gable(6.4, 1.4, 3.2), '#ffffff', 1, 0, 2.6, 12));
    return mergeGeometries(ps);
  })(),
  stall: mergeGeometries([
    ...[[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]].map(([x, z]) => part(box(.12, 2.6, .12), '#5a4128', 0, x, 1.1, z)),
    part(box(3.4, 0.08, 2.9), '#ffffff', 1, 0, 2.45, 0, 0.22),
    part(box(3.0, 0.9, 1.1), '#7a5a3a', 0, 0, 0.45, 0.7),
    part(box(0.6, 0.4, 0.5), '#b8823a', 0, -0.8, 1.1, 0.7), part(box(0.7, 0.3, 0.5), '#6a8a4a', 0, 0.5, 1.05, 0.6),
  ]),
  boat: (() => {
    const hull = box(1.9, 0.8, 8.5);
    const p = hull.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 2) p.setX(i, p.getX(i) * 0.25); if (p.getY(i) < 0) p.setX(i, p.getX(i) * 0.7); }
    return mergeGeometries([
      part(hull, '#5a4128', 0, 0, 0.15, 0),
      part(box(1.5, 0.9, 2.4), '#7a6a4a', 0, 0, 0.9, -1.8),
      part(box(0.12, 6.4, 0.12), '#3b2a1a', 0, 0, 3.4, 0.6),
      part(box(2.6, 3.8, 0.05), '#ffffff', 1, 0, 4.2, 0.7),
    ]);
  })(),
  person: mergeGeometries([
    part(box(0.36, 0.8, 0.26), '#3a3026', 0, 0, 0.4, 0),
    part(box(0.5, 0.78, 0.34), '#ffffff', 1, 0, 1.15, 0),
    part(box(0.22, 0.24, 0.22), '#c49a76', 0, 0, 1.68, 0),
    part(new THREE.ConeGeometry(0.34, 0.18, 7), '#b49a62', 0, 0, 1.86, 0),
  ]),
  bush: part(new THREE.IcosahedronGeometry(1, 0), '#ffffff', 1, 0, 0.5, 0),
  post: part(box(0.3, 3.6, 0.3), '#6a5238', 0, 0, 1.4, 0),
};

// 幟（なびく布）
// 引いて見たとき家並みが平板に見えないよう、家は実際の1.6〜1.8倍ほどの高さにする
stretchY(SHAPES.machiya, 3.9, 1.9, 1.4);
stretchY(SHAPES.kura, 5.2, 1.7, 1.3);
stretchY(SHAPES.noka, 2.6, 2.0, 1.5);
stretchY(SHAPES.barn, 2.3, 1.9, 1.4);
stretchY(SHAPES.buke, 3.8, 1.7, 1.3);
export const windU = { value: 0 };
export const FLAG_MAT = (() => {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = windU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        float fx = max(position.x, 0.0);
        transformed.z += sin(uTime * 3.2 + ph + fx * 5.0 + position.y * 1.3) * 0.22 * fx;`);
  };
  return m;
})();
export const FLAG_GEO = (() => {
  const pole = part(box(0.08, 6.4, 0.08), '#3b2a1a', 0, 0, 3.2, 0);
  const cloth = new THREE.PlaneGeometry(0.8, 3.6, 3, 6);
  cloth.translate(0.42, 4.3, 0);
  return { pole, cloth };
})();
