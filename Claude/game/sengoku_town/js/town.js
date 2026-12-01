// 城下町の試作 — 関ヶ原の地形・地表・森の描画をそのまま使い、内政の数値から城・町家・田・堤を組み立てる。
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyGroundDetail, nearbyStubble } from '../../sekigahara/js/terrain.js';

const Q = new URLSearchParams(location.search);
function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const clamp = THREE.MathUtils.clamp, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ───────────────── 地形データ（関ヶ原と同じ DEM） ─────────────────
const M = window.DEM_META;
const DW = M.width, DH = M.height, SX = M.meters_x, SY = M.meters_y;
const DEM = (() => {
  const bin = atob(window.DEM_B64);
  const f = new Float32Array(DW * DH);
  for (let i = 0; i < f.length; i++) f[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) / 10;
  return f;
})();
function heightAt(x, z) {
  const u = clamp((x / SX + 0.5) * (DW - 1), 0, DW - 1.001), v = clamp((z / SY + 0.5) * (DH - 1), 0, DH - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = DEM[j * DW + i], b = DEM[j * DW + i + 1], c = DEM[(j + 1) * DW + i], d = DEM[(j + 1) * DW + i + 1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}

// 城の位置：垂井の東、川の湾曲に囲まれた平地（関ヶ原の地形のまま、城の敷地だけ均す）
const CX = 4250, CZ = -700;
const H0 = heightAt(CX, CZ);
for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
  const x = (i / (DW - 1) - 0.5) * SX, z = (j / (DH - 1) - 0.5) * SY;
  const d = Math.max(Math.abs(x - CX), Math.abs(z - CZ));
  const w = 1 - smooth(240, 400, d);
  if (w > 0) DEM[j * DW + i] += (H0 - DEM[j * DW + i]) * w;
}

// 川の中心線（地表画像の水面から拾った点）
const RIVER = [[3500,-1522],[3550,-1506],[3600,-1486],[3650,-1480],[3700,-1468],[3750,-1456],[3800,-1452],[3850,-1432],[3900,-1406],[3950,-1380],[4000,-1346],[4050,-1292],[4100,-1254],[4150,-1230],[4200,-1212],[4250,-1212],[4300,-1214],[4350,-1242],[4400,-1282],[4450,-1308],[4500,-1326],[4550,-1312],[4600,-1280],[4650,-1222],[4700,-1154],[4750,-1090],[4800,-1014],[4850,-948],[4900,-920],[4950,-916],[5000,-924],[5100,-938],[5175,-948]];
function riverDist(x, z) {
  let best = Infinity;
  for (let i = 1; i < RIVER.length; i++) {
    const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i];
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
function riverZ(x) {
  for (let i = 1; i < RIVER.length; i++) if (RIVER[i][0] >= x) {
    const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i];
    return az + (bz - az) * (x - ax) / (bx - ax);
  }
  return RIVER[RIVER.length - 1][1];
}

// ───────────────── レンダラ ─────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc8ccc6, 0.00016);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 2, 60000);
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 8;
controls.maxDistance = 9000;
controls.screenSpacePanning = false;
controls.zoomToCursor = true;
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

{
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x8fa6bd) }, hor: { value: new THREE.Color(0xdad8cf) } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 p; void main(){ float h = clamp(normalize(p).y*2.2,0.,1.); gl_FragColor = vec4(mix(hor, top, h),1.); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 16), m);
  sky.renderOrder = -1;
  scene.add(sky);
}
// 朝の低い日差し。影は城下のまわりだけ取る。
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
const SUN_DIR = new THREE.Vector3(6000, 3800, 2600).normalize();
const FOCUS = new THREE.Vector3(CX, H0, CZ - 260);
sun.position.copy(FOCUS).addScaledVector(SUN_DIR, 3000);
sun.target.position.copy(FOCUS);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -950, right: 950, top: 950, bottom: -950, near: 100, far: 6000 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xc4d0dc, 0x5a5040, 1.15));

// ───────────────── 地形（関ヶ原の地表をそのまま貼る） ─────────────────
let updateStubble;
const loader = new THREE.TextureLoader();
const grain = loader.load(window.GROUND_DETAIL);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
{
  const geo = new THREE.PlaneGeometry(SX, SY, DW - 1, DH - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, DEM[i]);
  geo.computeVertexNormals();
  const tex = loader.load(window.GROUND_JPG, () => { buildTrees(tex.image); ready('trees'); });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  grain.anisotropy = tex.anisotropy;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  let pending = 2;
  const stubbleReady = () => { if (--pending === 0) updateStubble = nearbyStubble(THREE, scene, cover.image, SX, SY, heightAt, levee.image); };
  const cover = loader.load(window.GROUND_MASK, stubbleReady);
  const levee = loader.load(window.GROUND_LEVEE, stubbleReady);
  levee.anisotropy = tex.anisotropy;
  const water = loader.load(window.GROUND_WATER);
  water.anisotropy = tex.anisotropy;
  applyGroundDetail(mat, cover, grain, SX, SY, levee, water);
  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  scene.add(terrain);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(80000, 80000), new THREE.MeshLambertMaterial({ color: 0x6f6a4c }));
  outer.rotateX(-Math.PI / 2); outer.position.y = 5;
  scene.add(outer);
}

// ───────────────── 形状の部品 ─────────────────
function part(g, color, tint, x, y, z, rx = 0, ry = 0, rz = 0) {
  g = g.index ? g.toNonIndexed() : g;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), t = new Float32Array(n);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; t[i] = tint; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(t, 1));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// 切妻（棟は x 方向）
function gable(w, h, d) {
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
function hip(w, h, d, r) {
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
// 上ほど薄くなる石垣（長さ方向 x、底を y=0 に置く）
function taper(len, h, tb, tt) {
  const g = box(len, h, tb);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) p.setZ(i, p.getZ(i) * tt / tb);
  return g;
}
function tintMaterial() {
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
  };
  return m;
}
const MAT = tintMaterial();
const TILE = '#55585d', PLASTER = '#e6dfcd', WOODD = '#4b3a2a', STONE = '#8f8a80', THATCH = '#8a7350';

const SHAPES = {
  machiya: mergeGeometries([
    part(box(5.8, 5.6, 10.6), '#d6cdb6', 0, 0, 2.0, 0),
    part(box(5.84, 2.6, 0.2), WOODD, 0, 0, 1.3, 5.25),
    part(box(3.4, 0.7, 0.16), '#3a3028', 0, 0, 3.75, 5.32),
    part(gable(6.6, 2.0, 11.8), '#ffffff', 1, 0, 4.8, 0),
    part(box(6.7, 0.32, 0.55), '#34363a', 0, 0, 6.82, 0),
    part(box(6.3, 0.16, 1.7), '#4d5156', 0, 0, 2.85, 6.0, 0.36),
  ]),
  kura: mergeGeometries([
    part(box(4.6, 6.6, 6.4), PLASTER, 0, 0, 2.5, 0),
    part(box(4.7, 1.3, 6.5), '#3a3836', 0, 0, 0.2, 0),
    part(box(1.2, 1.0, 0.2), '#2a2826', 0, 0, 4.4, 3.25),
    part(gable(5.6, 1.6, 7.6), '#2f3134', 0, 0, 5.8, 0, 0, Math.PI / 2),
  ]),
  noka: mergeGeometries([
    part(box(8, 3.6, 5.6), '#8a7a62', 0, 0, 1.0, 0),
    part(hip(9.8, 4.4, 7.4, 2.4), '#ffffff', 1, 0, 2.8, 0),
    part(box(0.8, 0.6, 2.6), '#5a4a36', 0, 0, 7.0, 0),
  ]),
  buke: (() => {
    const W = '#e7e0cf', CAP = '#3e4044', ps = [
      part(box(15, 5.2, 10), '#cfc6b0', 0, 0, 1.6, -3),
      part(hip(17, 3.6, 12, 3.2), '#ffffff', 1, 0, 4.2, -3),
      part(box(8, 4.4, 7), '#cfc6b0', 0, 6.5, 1.2, 5),
      part(hip(9.6, 2.8, 8.6, 1.2), '#ffffff', 1, 6.5, 3.4, 5),
      part(new THREE.SphereGeometry(2.8, 7, 5), '#4d6a3a', 0, -7, 4.6, 7),
      part(new THREE.CylinderGeometry(.3, .35, 3, 5), '#5a4030', 0, -7, 1.5, 7),
    ];
    const wall = (len, x, z, ry) => {
      ps.push(part(box(len, 3.0, 0.6), W, 0, x, 0.7, z, 0, ry));
      ps.push(part(box(len + .4, 0.32, 1.3), CAP, 0, x, 2.3, z, 0, ry));
    };
    wall(26, 0, -12, 0); wall(24, -13, 0, Math.PI / 2); wall(24, 13, 0, Math.PI / 2);
    wall(10.5, -7.75, 12, 0); wall(10.5, 7.75, 12, 0);
    ps.push(part(box(5, 3.6, 1.6), WOODD, 0, 0, 1.0, 12));
    ps.push(part(gable(6.4, 1.4, 3.2), '#ffffff', 1, 0, 2.8, 12));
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
  soldier: mergeGeometries([
    part(box(0.15, 0.74, 0.24), '#2e2822', 0, -0.1, 0.37, 0), part(box(0.15, 0.74, 0.24), '#2e2822', 0, 0.1, 0.37, 0),
    part(box(0.52, 0.22, 0.36), '#ffffff', 1, 0, 0.8, 0), part(box(0.46, 0.5, 0.3), '#ffffff', 1, 0, 1.15, 0),
    part(box(0.2, 0.22, 0.22), '#c49a76', 0, 0, 1.5, 0), part(new THREE.ConeGeometry(0.31, 0.15, 6), '#ffffff', 1, 0, 1.66, 0),
    part(box(0.035, 4.6, 0.035), '#5a4128', 0, 0.34, 2.2, 0.05), part(new THREE.ConeGeometry(0.04, 0.32, 4), '#9a9a9a', 0, 0.34, 4.65, 0.05),
  ]),
  bush: part(new THREE.IcosahedronGeometry(1, 0), '#ffffff', 1, 0, 0.5, 0),
  post: part(box(0.32, 4.2, 0.32), '#6a5238', 0, 0, 1.6, 0),
};
// 幟（なびく布）
const windU = { value: 0 };
const FLAG_MAT = (() => {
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
const FLAG_GEO = (() => {
  const pole = part(box(0.08, 6.4, 0.08), '#3b2a1a', 0, 0, 3.2, 0);
  const cloth = new THREE.PlaneGeometry(0.8, 3.6, 3, 6);
  cloth.translate(0.42, 4.3, 0);
  return { pole, cloth };
})();

// ───────────────── 樹木（関ヶ原と同じ作り方、城下の中には植えない） ─────────────────
const CORE = { x0: 3860, x1: 4670, z0: -1265, z1: -395 };
const inCore = (x, z, m = 0) => x > CORE.x0 - m && x < CORE.x1 + m && z > CORE.z0 - m && z < CORE.z1 + m;
const EXTRA_TREES = [];
function buildTrees(img) {
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const rnd = rand(1600);
  const profile = [[.25, 2.2], [2.7, 2.5], [1.35, 5.0], [2.0, 4.5], [.82, 7.1], [1.24, 6.6], [0, 10.5]];
  const pineCrown = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 6);
  const leafCrown = new THREE.SphereGeometry(3.4, 8, 5);
  const cp = leafCrown.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const shape = 1 + .14 * Math.sin(1.8 * x + 1.2 * y) * Math.cos(z + .8 * y);
    cp.setXYZ(i, x * shape + .15 * y, y * .91 + .22 * Math.sin(z), z * shape);
  }
  leafCrown.computeVertexNormals();
  const conifer = mergeGeometries([part(pineCrown, '#ffffff', 1, 0, 0, 0), part(new THREE.CylinderGeometry(0.25, 0.3, 2.5, 4), '#907860', 0, 0, 1.25, 0)]);
  const broad = mergeGeometries([part(leafCrown, '#ffffff', 1, 0, 5.8, 0), part(new THREE.CylinderGeometry(0.3, 0.35, 3.5, 4), '#907860', 0, 0, 1.75, 0)]);
  const CH = 6, chunks = {};
  const step = 13;
  for (let z = -SY / 2; z < SY / 2; z += step) for (let x = -SX / 2; x < SX / 2; x += step) {
    const jx = x + rnd() * step, jz = z + rnd() * step;
    const ix = Math.floor((jx / SX + 0.5) * cv.width), iz = Math.floor((jz / SY + 0.5) * cv.height);
    const o = (iz * cv.width + ix) * 4;
    const R = px[o], G = px[o + 1], B = px[o + 2];
    if (B >= G * .93 && B > R * 1.14) continue;
    const forest = G > R * 1.02 && G < 110 && (R + G + B) < 215;
    const lone = !forest && rnd() < 0.0012;
    if (!forest && !lone) continue;
    if (forest && rnd() < 0.25) continue;
    if (inCore(jx, jz, 30) || riverDist(jx, jz) < 12) continue;
    const kind = (forest && G > R * 1.15) || rnd() < 0.35 ? 'c' : 'b';
    const key = kind + Math.floor((jx / SX + 0.5) * CH) + '_' + Math.floor((jz / SY + 0.5) * CH);
    (chunks[key] ||= []).push([jx, jz, R, G, B, 1]);
  }
  for (const [x, z, kind, s] of EXTRA_TREES) (chunks[kind + 'x'] ||= []).push([x, z, kind === 'c' ? 52 : 70, kind === 'c' ? 74 : 86, 40, s]);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const foliage = tintMaterial();
  const base = foliage.onBeforeCompile;
  foliage.onBeforeCompile = (shader) => {
    base(shader);
    shader.uniforms.leafGrain = { value: grain };
    const vary = 'varying vec3 treePoint; varying float treeDepth; varying float crown;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      treePoint = (instanceMatrix * vec4(position,1.0)).xyz;
      treeDepth = -mvPosition.z;
      crown = tint;`);
    shader.fragmentShader = vary + 'uniform sampler2D leafGrain;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (treeDepth < 220.0) {
        vec2 q = treePoint.xy + treePoint.z * vec2(.71,.42);
        float fine = texture2D(leafGrain, q / 1.55).b;
        float clump = texture2D(leafGrain, q / 5.3).r;
        float nearTree = 1.0 - smoothstep(75.0,220.0,treeDepth);
        float leaves = fine * .66 + clump * .34;
        if (crown > .5 && leaves < .27 * nearTree) discard;
        float bark = texture2D(leafGrain,q * vec2(1.6,.28)).g;
        diffuseColor.rgb *= 1.0 + nearTree * mix((bark-.5)*1.1,(leaves-.40)*2.2,crown);
      }`);
  };
  for (const [key, list] of Object.entries(chunks)) {
    const mesh = new THREE.InstancedMesh(key[0] === 'c' ? conifer : broad, foliage, list.length);
    list.forEach(([x, z, R, G, B, sc], i) => {
      dummy.position.set(x, heightAt(x, z) - 0.5, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      const s = (0.7 + rnd() * 0.8) * sc;
      dummy.scale.set(s, s * (0.8 + rnd() * 0.5), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      col.setRGB((R + 21) / 255, (G + 26) / 255, (B + 13) / 255, THREE.SRGBColorSpace);
      mesh.setColorAt(i, col);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

// ───────────────── 町割り ─────────────────
const rnd = rand(1560);
const VSTREETS = [4050, 4150, 4250, 4350, 4450, 4550];
const HSTREETS = [-900, -980, -1060, -1140];
const MARKET = { x0: CX - 46, x1: CX + 46, z0: -1180, z1: -1128 };
const TEMPLE = { x: 3925, z: -1010 };
const PORT = { x: CX + 70 };
const reserved = (x, z, m = 0) =>
  (x > MARKET.x0 - m && x < MARKET.x1 + m && z > MARKET.z0 - m && z < MARKET.z1 + m) ||
  (Math.abs(x - TEMPLE.x) < 52 + m && Math.abs(z - TEMPLE.z) < 50 + m);
const LOTS = { machiya: [], kura: [], buke: [], noka: [], stall: [], rkura: [], boat: [] };
const STREETS = []; // [ax, az, bx, bz, 優先度の目安]

function lot(kind, x, z, ang, pr, sx = 1, sz = 1) { LOTS[kind].push({ x, z, ang, pr, sx, sz }); }
// 縦の通り（南北）
for (const sx of VSTREETS) {
  const zEnd = riverZ(sx) + 42;
  STREETS.push([sx, -892, sx, zEnd, 'm']);
  for (let z = -896; z > zEnd; ) {
    const front = 5.6 + rnd() * 2.8, depth = 10 + rnd() * 3.5;
    z -= front / 2;
    for (const s of [-1, 1]) {
      const x = sx + s * (4.2 + depth / 2);
      if (HSTREETS.some((h) => Math.abs(z - h) < 9 + front / 2) || reserved(x, z, 4) || riverDist(x, z) < 26) continue;
      const pr = Math.abs(sx - CX) * 1.0 + Math.abs(z + 1000) * 0.45 + rnd() * 70 - (sx === CX ? 160 : 0);
      lot('machiya', x, z, Math.atan2(-s, 0), pr, front / 6, depth / 11);
      if (rnd() < 0.2) lot('kura', x + s * (depth / 2 + 4), z, Math.atan2(-s, 0), pr + 40);
    }
    z -= front / 2 + 0.5;
  }
}
// 横の通り（東西）
for (const hz of HSTREETS) {
  let xa = 4000, xb = 4600;
  while (riverDist(xb, hz) < 40) xb -= 10;
  STREETS.push([xa, hz, xb, hz, 'm']);
  for (let x = xa + 4; x < xb; ) {
    const front = 5.6 + rnd() * 2.8, depth = 10 + rnd() * 3.5;
    x += front / 2;
    for (const s of [-1, 1]) {
      if (hz === -900 && s === 1) continue; // 南は堀に面する
      const z = hz + s * (4.2 + depth / 2);
      if (VSTREETS.some((v) => Math.abs(x - v) < 9 + front / 2) || reserved(x, z, 4) || riverDist(x, z) < 26) continue;
      const pr = Math.abs(x - CX) * 1.0 + Math.abs(hz + 1000) * 0.45 + rnd() * 70 + 40;
      lot('machiya', x, z, s > 0 ? Math.PI : 0, pr, front / 6, depth / 11);
      if (rnd() < 0.2) lot('kura', x, z + s * (depth / 2 + 4), s > 0 ? Math.PI : 0, pr + 40);
    }
    x += front / 2 + 0.5;
  }
}
// 武家屋敷：城を囲む二重の通りの外側
for (const [ring, RX, RZ] of [[0, 196, 184], [1, 268, 256]]) {
  const off = 17, pr = ring * 1000;
  STREETS.push([CX - RX, CZ - 150, CX - RX, CZ + RZ, ring], [CX + RX, CZ - 150, CX + RX, CZ + RZ, ring], [CX - RX, CZ + RZ, CX + RX, CZ + RZ, ring]);
  for (let z = CZ - 150; z < CZ + RZ - 12; z += 30) {
    lot('buke', CX - RX - off, z, Math.PI / 2, pr + rnd());
    lot('buke', CX + RX + off, z, -Math.PI / 2, pr + rnd());
  }
  for (let x = CX - RX + 4; x <= CX + RX - 4; x += 30) lot('buke', x, CZ + RZ + off, Math.PI, pr + rnd());
}
// 市の店
for (const z of [-1172, -1156, -1140]) for (let x = MARKET.x0 + 6; x < MARKET.x1 - 4; x += 6.5) {
  if (Math.abs(x - CX) < 7) continue;
  lot('stall', x, z, (z === -1156) ? Math.PI : 0, Math.abs(x - CX) + rnd() * 20);
}
// 河岸の蔵と舟
for (let x = 4080; x < 4470; x += 9) {
  if (VSTREETS.some((v) => Math.abs(x - v) < 12) || Math.abs(x - PORT.x) < 14) continue;
  const z = riverZ(x) + 30;
  if (reserved(x, z, 3)) continue;
  lot('rkura', x, z, 0, Math.abs(x - PORT.x) + rnd() * 30);
}
for (let i = 0; i < 9; i++) {
  const x = PORT.x - 70 + i * 17 + rnd() * 6, z = riverZ(x) + 2.6 * (i % 2 ? 1 : -1);
  const dz = riverZ(x + 5) - riverZ(x - 5);
  lot('boat', x, z, Math.atan2(10, dz), Math.abs(x - PORT.x));
}
// 郊外の村（開墾が進むと村が増える）
const HAMLETS = [[3700, -880], [3760, -420], [4820, -560], [4300, -250], [3980, -300], [4960, -760], [3600, -640], [4640, -260], [3560, -1180], [5000, -400]];
HAMLETS.forEach(([hx, hz], k) => {
  for (let i = 0; i < 8; i++) {
    const a = rnd() * 6.28, d = 8 + rnd() * 40, x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d;
    if (inCore(x, z, 10) || riverDist(x, z) < 26) continue;
    lot('noka', x, z, rnd() * 3.14, k * 10 + i);
  }
  for (let i = 0; i < 12; i++) {
    const a = rnd() * 6.28, d = 30 + rnd() * 30;
    EXTRA_TREES.push([hx + Math.cos(a) * d, hz + Math.sin(a) * d, rnd() < .5 ? 'c' : 'b', 0.9]);
  }
});
for (const k of Object.keys(LOTS)) LOTS[k].sort((a, b) => a.pr - b.pr);
// 寺の森、城の松
for (let i = 0; i < 46; i++) {
  const a = rnd() * 6.28, r = 40 + rnd() * 14;
  EXTRA_TREES.push([TEMPLE.x + Math.cos(a) * r * 1.05, TEMPLE.z + Math.sin(a) * r, rnd() < .7 ? 'c' : 'b', 1.1]);
}

// 区画ごとの InstancedMesh。数値が上がると先頭から順に建つ。
const COLORS = {
  machiya: ['#55585d', '#4a4d52', '#5e6064', '#606366', '#52504c'],
  kura: ['#ffffff'], rkura: ['#ffffff'],
  buke: ['#4a4d52', '#55585d', '#505357'],
  noka: ['#8a7350', '#7a6648', '#94805a', '#6f5e44'],
  stall: ['#2f4a7a', '#e8e2d0', '#8a3a2a', '#b8862a', '#3f5f4a'],
  boat: ['#e8e2d0', '#d8d0bc'],
};
const builds = {};
for (const [kind, list] of Object.entries(LOTS)) {
  const geo = SHAPES[kind === 'rkura' ? 'kura' : kind];
  const mesh = new THREE.InstancedMesh(geo, MAT, Math.max(1, list.length));
  mesh.count = 0;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const r = rand(kind.length * 977), col = new THREE.Color(), pal = COLORS[kind];
  list.forEach((l, i) => {
    l.y = heightAt(l.x, l.z) - (kind === 'boat' ? 0.6 : 0);
    if (kind === 'boat') l.y = heightAt(l.x, l.z) + 0.1;
    l.rs = 0.92 + r() * 0.16;
    l.sy = kind === 'machiya' ? (r() < 0.25 ? 1.3 : 0.88 + r() * 0.2) : 1;
    mesh.setColorAt(i, col.set(pal[Math.floor(r() * pal.length)]).multiplyScalar(0.9 + r() * 0.2));
  });
  scene.add(mesh);
  builds[kind] = { mesh, list, n: 0, born: new Float32Array(list.length).fill(-99), done: new Uint8Array(list.length).fill(1) };
}
const dummy = new THREE.Object3D();
function placeLot(b, i, grow) {
  const l = b.list[i];
  dummy.position.set(l.x, l.y, l.z);
  dummy.rotation.set(0, l.ang, 0);
  dummy.scale.set(l.sx * l.rs, Math.max(0.001, grow) * l.rs * l.sy, l.sz * l.rs);
  dummy.updateMatrix();
  b.mesh.setMatrixAt(i, dummy.matrix);
}
function setCount(kind, n, animate) {
  const b = builds[kind];
  n = clamp(Math.round(n), 0, b.list.length);
  const t = clock.elapsedTime, from = b.n;
  for (let i = b.n; i < n; i++) {
    b.born[i] = animate ? t + (i - b.n) * Math.min(0.06, 1.6 / (n - b.n)) : -99;
    b.done[i] = animate ? 0 : 1;
    placeLot(b, i, animate ? 0 : 1);
    if (animate) dustAt(b.list[i].x, b.list[i].y, b.list[i].z, b.born[i], 3);
  }
  b.n = n;
  b.mesh.count = n;
  b.mesh.instanceMatrix.needsUpdate = true;
  return b.list.slice(Math.min(from, n), n);
}
const easeBack = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function animateBuilds(t) {
  for (const b of Object.values(builds)) {
    let dirty = false;
    for (let i = 0; i < b.n; i++) {
      if (b.done[i]) continue;
      const age = t - b.born[i];
      if (age > 0.8) { placeLot(b, i, 1); b.done[i] = 1; } else placeLot(b, i, age < 0 ? 0 : easeBack(clamp(age / 0.8, 0, 1)));
      dirty = true;
    }
    if (dirty) b.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ───────────────── 寺 ─────────────────
const temple = new THREE.Group();
{
  const ps = [
    part(box(28, 1.4, 21), '#9a958a', 0, 0, 0.2, 0),
    part(box(22, 7.5, 15.5), '#5a4030', 0, 0, 4.4, 0),
    part(box(22.2, 1.2, 15.7), PLASTER, 0, 0, 7.4, 0),
    part(hip(30, 8.5, 23, 5.5), '#4a4d52', 0, 0, 7.9, 0),
    part(box(11, 6.5, 6), '#5a4030', 0, 0, 3.0, 42),
    part(hip(14, 3.6, 8.4, 3.5), '#4a4d52', 0, 0, 6.2, 42),
  ];
  const wall = (len, x, z, ry) => { ps.push(part(box(len, 3, 0.9), '#c8b48a', 0, x, 0.9, z, 0, ry), part(box(len + .4, 0.4, 1.6), '#3e4044', 0, x, 2.6, z, 0, ry)); };
  wall(100, 0, -40, 0); wall(80, -50, 0, Math.PI / 2); wall(80, 50, 0, Math.PI / 2); wall(44, -28, 40, 0); wall(44, 28, 40, 0);
  const main = new THREE.Mesh(mergeGeometries(ps), MAT);
  main.castShadow = main.receiveShadow = true;
  temple.add(main);
  const pg = [part(box(9, 1.2, 9), '#9a958a', 0, 0, 0.3, 0)];
  let y = 0.9;
  for (let k = 0; k < 5; k++) {
    const s = 6.2 - k * 0.45;
    pg.push(part(box(s, 2.6, s), '#6b4a33', 0, 0, y + 1.3, 0));
    pg.push(part(hip(s + 3.6, 1.5, s + 3.6, 0.01), '#3e4044', 0, 0, y + 2.4, 0));
    y += 3.2;
  }
  pg.push(part(box(0.35, 8, 0.35), '#b49a5a', 0, 0, y + 3.2, 0));
  const pagoda = new THREE.Mesh(mergeGeometries(pg), MAT);
  pagoda.position.set(-30, 0, 18);
  pagoda.castShadow = pagoda.receiveShadow = true;
  temple.add(pagoda);
  temple.position.set(TEMPLE.x, heightAt(TEMPLE.x, TEMPLE.z), TEMPLE.z);
  temple.rotation.y = Math.PI;
  temple.userData = { main, pagoda };
  scene.add(temple);
}

// ───────────────── 舟着場 ─────────────────
const port = new THREE.Group();
{
  const z0 = riverZ(PORT.x);
  const ps = [part(box(9, 0.5, 22), '#6a5238', 0, 0, 0.4, 0)];
  for (const x of [-4, 4]) for (const z of [-10, -4, 2, 8]) ps.push(part(box(.4, 3, .4), '#4b3a2a', 0, x, -0.6, z));
  ps.push(part(box(10, 4, 6), WOODD, 0, 0, 2.4, 14), part(gable(11, 1.8, 7.2), '#4a4d52', 0, 0, 4.4, 14));
  const m = new THREE.Mesh(mergeGeometries(ps), MAT);
  m.castShadow = m.receiveShadow = true;
  port.add(m);
  port.position.set(PORT.x, heightAt(PORT.x, z0 + 14), z0 + 4);
  scene.add(port);
}

// ───────────────── 堤（治水） ─────────────────
const levee = (() => {
  const sides = [];
  for (const side of [1, -1]) {
    const pts = RIVER.filter(([x]) => x >= 3940 && x <= 4860);
    const pos = [], col = [], idx = [];
    const prof = [[-7.5, 0], [-2.2, 1], [2.2, 1], [7.5, 0]];
    const c1 = new THREE.Color('#66683f'), c2 = new THREE.Color('#77784a');
    pts.forEach(([x, z], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
      let nx = -(bz - az), nz = bx - ax; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      if (nz < 0) { nx = -nx; nz = -nz; }
      for (const [o, h] of prof) {
        const px = x + nx * (side * 16 + o), pz = z + nz * (side * 16 + o);
        pos.push(px, h, pz);
        const c = h > 0 ? c2 : c1; col.push(c.r, c.g, c.b);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 3; k++) {
      const a = i * 4 + k, b = a + 1, c = a + 4, d = a + 5;
      if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const prof01 = pos.filter((_, i) => i % 3 === 1);
    const base = [];
    for (let i = 0; i < pos.length; i += 3) base.push(heightAt(pos[i], pos[i + 2]));
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    sides.push({ mesh, base, prof01 });
  }
  return { sides, k: -1, set(k) {
    if (Math.abs(k - this.k) < 1e-3) return;
    this.k = k;
    for (const s of this.sides) {
      const p = s.mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, s.base[i] - 0.6 + s.prof01[i] * 3.4 * k + 0.6 * Math.min(1, k * 4));
      p.needsUpdate = true;
      s.mesh.geometry.computeVertexNormals();
      s.mesh.visible = k > 0.01;
    }
  } };
})();

// ───────────────── 城（砦 → 平城 → 天守） ─────────────────
const castle = { groups: [], extent: [[62, 52], [114, 104], [180, 170]] };
const WATER_MAT = new THREE.MeshPhongMaterial({ color: 0x324e4b, specular: 0x5a6e70, shininess: 90 });
function moatRing(hx, hz, w) {
  const gs = [];
  const add = (sx, sz, x, z) => { const g = new THREE.PlaneGeometry(sx, sz); g.rotateX(-Math.PI / 2); g.translate(x, 0.25, z); gs.push(g); };
  add(2 * hx + 2 * w, w, 0, -hz - w / 2); add(2 * hx + 2 * w, w, 0, hz + w / 2);
  add(w, 2 * hz, -hx - w / 2, 0); add(w, 2 * hz, hx + w / 2, 0);
  const m = new THREE.Mesh(mergeGeometries(gs), WATER_MAT);
  m.receiveShadow = true;
  return m;
}
// 石垣と塀。gap は北面中央の門の幅。
function wallRing(ps, hx, hz, h, gap) {
  const seg = (len, x, z, ry) => {
    ps.push(part(taper(len, h + 2, 6, 2.4), STONE, 0, x, -2, z, 0, ry));
    ps.push(part(box(len, 1.9, 0.5), PLASTER, 0, x, h + 0.95, z, 0, ry));
    ps.push(part(box(len + .3, 0.3, 1.2), '#3e4044', 0, x, h + 2.0, z, 0, ry));
  };
  const half = (2 * hx - gap) / 2;
  seg(half, -hx + half / 2, -hz, 0); seg(half, hx - half / 2, -hz, 0);
  seg(2 * hx, 0, hz, 0); seg(2 * hz, -hx, 0, Math.PI / 2); seg(2 * hz, hx, 0, Math.PI / 2);
}
function yagura(ps, x, y, z, s) {
  ps.push(part(box(s, 4.2, s), PLASTER, 0, x, y + 2.1, z));
  ps.push(part(box(s + .1, 1.1, s + .1), '#2e2a26', 0, x, y + 0.55, z));
  ps.push(part(hip(s + 3, 2, s + 3, 0.6), TILE, 0, x, y + 4.2, z));
  ps.push(part(box(s - 2, 3.4, s - 2), PLASTER, 0, x, y + 6.6, z));
  ps.push(part(hip(s + 1.4, 2.4, s + 1.4, 1.6), TILE, 0, x, y + 8.2, z));
}
// 櫓門：石垣の切れ目に渡した櫓と、閉じた門扉
function gate(ps, x, H, z, w) {
  ps.push(part(box(w, 4.6, 6), PLASTER, 0, x, H + 1.3, z));
  ps.push(part(box(w + .1, 1.1, 6.1), '#2e2a26', 0, x, H - 0.45, z));
  ps.push(part(box(w * 0.5, H - 1, 1.0), '#3a2a1a', 0, x, (H - 1) / 2, z));
  for (const s of [-1, 1]) ps.push(part(box(1.1, H - 1, 1.3), '#2e2416', 0, x + s * w * 0.27, (H - 1) / 2, z));
  ps.push(part(hip(w + 3, 2.4, 9, w / 2 - 1), TILE, 0, x, H + 3.4, z));
}
const flags = [];
function addFlags(group, pts, color) {
  const pole = new THREE.InstancedMesh(FLAG_GEO.pole, MAT, pts.length);
  const cloth = new THREE.InstancedMesh(FLAG_GEO.cloth, FLAG_MAT, pts.length);
  const c = new THREE.Color(color);
  pts.forEach(([x, y, z, a = 0], i) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
    pole.setMatrixAt(i, dummy.matrix); cloth.setMatrixAt(i, dummy.matrix); cloth.setColorAt(i, c);
  });
  group.add(pole, cloth);
  return { pole, cloth };
}
{
  // 砦：柵と物見櫓、茅葺の小屋
  const g = new THREE.Group();
  const [hx, hz] = castle.extent[0];
  const posts = [];
  const r = rand(7);
  for (let x = -hx; x <= hx; x += 0.9) { if (Math.abs(x) > 5) posts.push([x, -hz]); posts.push([x, hz]); }
  for (let z = -hz; z <= hz; z += 0.9) { posts.push([-hx, z]); posts.push([hx, z]); }
  const pm = new THREE.InstancedMesh(SHAPES.post, MAT, posts.length);
  posts.forEach(([x, z], i) => { dummy.position.set(x, 0, z); dummy.rotation.set(0, r(), 0); dummy.scale.set(1, 0.85 + r() * 0.3, 1); dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix); });
  pm.castShadow = true;
  g.add(pm);
  const ps = [];
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) ps.push(part(box(.4, 10, .4), '#5a4128', 0, 18 + x, 5, -20 + z));
  ps.push(part(box(5.4, .4, 5.4), '#6a5238', 0, 18, 9.6, -20), part(box(5.4, 1.1, .2), '#6a5238', 0, 18, 10.3, -22.6), part(hip(6.6, 2, 6.6, .2), THATCH, 0, 18, 11.6, -20));
  for (const [x, z, a] of [[-20, 10, 0], [-28, -18, 1.2], [10, 24, 0.3], [30, 8, 1.6]]) {
    ps.push(part(box(10, 3.4, 6.5), '#8a7a62', 0, x, 1.2, z, 0, a), part(hip(11.8, 4.4, 8.4, 3), THATCH, 0, x, 2.9, z, 0, a));
  }
  ps.push(part(box(3, 6, .5), '#5a4128', 0, -5, 3, -hz), part(box(3, 6, .5), '#5a4128', 0, 5, 3, -hz), part(box(13, .6, .8), '#5a4128', 0, 0, 6, -hz));
  const m = new THREE.Mesh(mergeGeometries(ps), MAT);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  addFlags(g, [[-8, 0, -hz - 1], [8, 0, -hz - 1], [16, 10, -20]], '#b3261c');
  castle.groups.push(g);
}
{
  // 平城：本丸の石垣と堀、隅櫓、大手門、御殿
  const g = new THREE.Group();
  const [ex, ez] = castle.extent[1];
  const hx = 92, hz = 82, H = 7;
  const ps = [];
  wallRing(ps, hx, hz, H, 14);
  for (const [x, z] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) yagura(ps, x * 0.96, H, z * 0.95, 9);
  gate(ps, 0, H, -hz, 15);
  ps.push(part(box(10, 0.8, ex - hz + 4), '#6a5238', 0, 0, 0.6, -(hz + ex) / 2));
  ps.push(part(box(46, 5.2, 24), '#d8cfba', 0, 6, 2.0, 18), part(hip(50, 6, 28, 12), TILE, 0, 6, 4.6, 18));
  ps.push(part(box(26, 4.6, 16), '#d8cfba', 0, -40, 1.8, -34), part(hip(29, 4.6, 19, 6), TILE, 0, -40, 4.1, -34));
  ps.push(part(box(18, 4.2, 12), '#d8cfba', 0, 50, 1.6, 50), part(hip(21, 4.2, 15, 4), TILE, 0, 50, 3.7, 50));
  // 堀の外側の土手
  for (const [sx, sz, x, z] of [[2 * ex + 4, 1.4, 0, -ez - 1], [2 * ex + 4, 1.4, 0, ez + 1], [1.4, 2 * ez, -ex - 1, 0], [1.4, 2 * ez, ex + 1, 0]])
    ps.push(part(box(sx, 1.6, sz), '#7f786c', 0, x, 0.1, z));
  const m = new THREE.Mesh(mergeGeometries(ps), MAT);
  m.castShadow = m.receiveShadow = true;
  g.add(m, moatRing(hx + 3, hz + 3, ex - hx - 4));
  const fl = [];
  for (let x = -hx + 10; x < hx - 8; x += 14) if (Math.abs(x) > 12) fl.push([x, H + 0.4, -hz + 1.2]);
  addFlags(g, fl, '#b3261c');
  castle.groups.push(g);
}
{
  // 天守と二の丸
  const g = new THREE.Group();
  const [ex, ez] = castle.extent[2];
  const hx = 158, hz = 148, H = 5.2;
  const ps = [];
  wallRing(ps, hx, hz, H, 16);
  for (const [x, z] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz], [-hx, 0], [hx, 0]]) yagura(ps, x * 0.975, H, z * 0.97, 8);
  gate(ps, 0, H, -hz, 16);
  ps.push(part(box(10, 0.8, ex - hz + 4), '#6a5238', 0, 0, 0.6, -(hz + ex) / 2));
  // 天守台と五重の天守
  const tx = 30, tz = -22;
  ps.push(part(new THREE.CylinderGeometry(13.5, 17, 11, 4, 1), STONE, 0, tx, 5.0, tz, 0, Math.PI / 4));
  let y = 10.5;
  const W = [19, 16, 13.2, 10.6, 8.2];
  W.forEach((w, k) => {
    const h = k === 4 ? 4.6 : 4.2;
    ps.push(part(box(w, h, w * 0.86), PLASTER, 0, tx, y + h / 2, tz));
    ps.push(part(box(w + .1, 1.4, w * 0.86 + .1), '#2e2a26', 0, tx, y + 0.7, tz));
    if (k < 4) {
      ps.push(part(hip(w + 4.2, 2.2, w * 0.86 + 4.2, w / 2 - 2), TILE, 0, tx, y + h - 0.4, tz));
      if (k % 2 === 1) ps.push(part(gable(w * 0.5, 2.4, 3.4), TILE, 0, tx, y + h + 0.6, tz - w * 0.43 - 0.2));
    } else {
      ps.push(part(hip(w + 4.6, 4.2, w * 0.86 + 4.6, 2.6), TILE, 0, tx, y + h - 0.4, tz));
      ps.push(part(box(0.7, 1.1, 0.7), '#c8a040', 0, tx - 2.8, y + h + 3.9, tz), part(box(0.7, 1.1, 0.7), '#c8a040', 0, tx + 2.8, y + h + 3.9, tz));
    }
    y += h;
  });
  ps.push(part(box(30, 4.4, 14), '#d8cfba', 0, -100, 1.6, 100), part(hip(33, 4.2, 17, 8), TILE, 0, -100, 3.8, 100));
  ps.push(part(box(22, 4.4, 12), '#d8cfba', 0, 110, 1.6, -100), part(hip(25, 4.2, 15, 6), TILE, 0, 110, 3.8, -100));
  for (const [x, z] of [[-120, -110], [-128, -96], [120, 110]]) ps.push(part(box(5, 6, 7), PLASTER, 0, x, 2.6, z), part(gable(6, 1.6, 8), '#2f3134', 0, x, 5.6, z, 0, Math.PI / 2));
  for (const [sx, sz, x, z] of [[2 * ex + 4, 1.4, 0, -ez - 1], [2 * ex + 4, 1.4, 0, ez + 1], [1.4, 2 * ez, -ex - 1, 0], [1.4, 2 * ez, ex + 1, 0]])
    ps.push(part(box(sx, 1.6, sz), '#7f786c', 0, x, 0.1, z));
  const m = new THREE.Mesh(mergeGeometries(ps), MAT);
  m.castShadow = m.receiveShadow = true;
  g.add(m, moatRing(hx + 3, hz + 3, ex - hx - 4));
  const fl = [];
  for (let x = -hx + 12; x < hx - 10; x += 16) if (Math.abs(x) > 14) fl.push([x, H + 0.4, -hz + 1.2]);
  addFlags(g, fl, '#b3261c');
  castle.groups.push(g);
}
for (const g of castle.groups) { g.position.set(CX, H0, CZ); g.visible = false; scene.add(g); }
for (let i = 0; i < 10; i++) EXTRA_TREES.push([CX - 60 + i * 7 + rnd() * 3, CZ + 62 + rnd() * 6, 'c', 0.8]);

// ───────────────── 原野（開墾前の土地）を地表に重ねる ─────────────────
const A = { x0: 3300, x1: 5150, z0: -1450, z1: 50 };
const GSCALE = 1.2; // px/m
const gcv = document.createElement('canvas');
gcv.width = Math.round((A.x1 - A.x0) * GSCALE); gcv.height = Math.round((A.z1 - A.z0) * GSCALE);
const gctx = gcv.getContext('2d');
const groundTex = new THREE.CanvasTexture(gcv);
groundTex.colorSpace = THREE.SRGBColorSpace;
groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
{
  const sx = 10, w = A.x1 - A.x0, h = A.z1 - A.z0;
  const g = new THREE.PlaneGeometry(w, h, Math.round(w / sx), Math.round(h / sx));
  g.rotateX(-Math.PI / 2);
  g.translate((A.x0 + A.x1) / 2, 0, (A.z0 + A.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) + 0.22);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: groundTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.receiveShadow = true;
  m.renderOrder = 1;
  scene.add(m);
}
function tile(base, strokes, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), r = rand(seed);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (const [color, n, s0, s1] of strokes) {
    x.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const px = r() * 256, py = r() * 256, s = s0 + r() * (s1 - s0);
      x.beginPath(); x.ellipse(px, py, s, s * (0.4 + r() * 0.6), r() * 3, 0, 6.3); x.fill();
      for (const [ox, oy] of [[-256, 0], [256, 0], [0, -256], [0, 256]]) if (px + ox > -s && px + ox < 256 + s && py + oy > -s && py + oy < 256 + s) { x.beginPath(); x.ellipse(px + ox, py + oy, s, s * .7, 0, 0, 6.3); x.fill(); }
    }
  }
  const p = gctx.createPattern(c, 'repeat');
  p.setTransform(new DOMMatrix().scale(1 / GSCALE));
  return p;
}
const PAT = {
  wild: tile('#7b7849', [['#8f8a56', 1400, .6, 2.2], ['#6a6a40', 1200, .6, 2.2], ['#a39a62', 500, .5, 1.6], ['#5f6239', 500, 1, 3], ['#55593a', 90, 2, 4]], 3),
  marsh: tile('#65684c', [['#55625a', 160, 2, 7], ['#737654', 1200, .6, 2.2], ['#4e5a50', 200, 1, 4], ['#848052', 700, .5, 1.6]], 5),
  earth: tile('#a39070', [['#988567', 500, 1, 3], ['#b09c7a', 400, 1, 2.5], ['#8d7b5f', 120, 2, 4]], 7),
  street: tile('#c1b08c', [['#b5a481', 500, 1, 3], ['#cbbb98', 300, 1, 2], ['#a99878', 80, 1, 2]], 9),
  gravel: tile('#a69c86', [['#968c78', 700, .5, 1.5], ['#b3aa94', 500, .5, 1.5], ['#8a806c', 60, 1, 3]], 11),
  yard: tile('#8c8a62', [['#7d7c56', 600, 1, 3], ['#9a966c', 400, 1, 2.5], ['#a3977a', 140, 2, 6]], 13),
  burnt: tile('#4a443c', [['#3a3530', 500, 1, 3], ['#5e554a', 300, 1, 3], ['#2a2624', 120, 1, 4]], 15),
};
// 開墾の区画：城から近い順に、少しばらつかせて田に変わる
const CELLS = [];
{
  const r = rand(77);
  for (let z = A.z0 + 20; z < A.z1 - 20; z += 40) for (let x = A.x0 + 20; x < A.x1 - 20; x += 40) {
    if (inCore(x, z, -10) || riverDist(x, z) < 18) continue;
    const blobs = [];
    for (let k = 0; k < 7; k++) blobs.push([x + (r() - .5) * 34, z + (r() - .5) * 34, 13 + r() * 12, r() * 3]);
    CELLS.push({ x, z, pr: Math.hypot(x - CX, z - CZ) + r() * 420, blobs, a: 1, target: 1 });
  }
  CELLS.sort((a, b) => a.pr - b.pr);
}
// 原野の藪（3D）。開墾が遅い区画ほど先頭に置き、数を減らすと近い区画から消える。
const bushes = (() => {
  const r = rand(91), list = [];
  for (let ci = CELLS.length - 1; ci >= 0; ci--) {
    const c = CELLS[ci];
    for (let k = 0; k < 6; k++) {
      const [bx, bz, br] = c.blobs[Math.floor(r() * c.blobs.length)];
      const a = r() * 6.28, d = r() * br * 0.8, x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d;
      if (riverDist(x, z) < 14) continue;
      list.push({ x, z, ci, s: 0.8 + r() * 1.8, c: r() });
    }
  }
  const mesh = new THREE.InstancedMesh(SHAPES.bush, MAT, list.length);
  const col = new THREE.Color();
  list.forEach((b, i) => {
    dummy.position.set(b.x, heightAt(b.x, b.z), b.z); dummy.rotation.set(r(), r() * 6, 0);
    dummy.scale.set(b.s * 1.3, b.s * (0.6 + r() * .5), b.s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, col.set(b.c < .55 ? '#556238' : b.c < .85 ? '#6d6a3c' : '#7d6a40'));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, list };
})();
const CANALS = [[[3990, -1352], [3880, -1160], [3830, -860], [3790, -520], [3760, -180]], [[4705, -1150], [4730, -900], [4760, -600], [4800, -260]], [[4060, -1290], [4000, -1180], [3960, -1100]]];
function paintGround() {
  const s = GSCALE;
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.clearRect(0, 0, gcv.width, gcv.height);
  gctx.setTransform(s, 0, 0, s, -A.x0 * s, -A.z0 * s);
  // 原野
  gctx.fillStyle = PAT.wild;
  for (const c of CELLS) {
    if (c.a < 0.01) continue;
    gctx.globalAlpha = c.a;
    gctx.beginPath();
    for (const [x, z, rr, rot] of c.blobs) { gctx.moveTo(x + rr, z); gctx.ellipse(x, z, rr, rr * 0.8, rot, 0, 6.3); }
    gctx.fill();
  }
  gctx.globalAlpha = 1;
  // 堤のない川べりの湿地
  const marsh = clamp((45 - state.chisui) / 30, 0, 1) * state.marshA;
  if (marsh > 0.01) {
    gctx.globalAlpha = marsh;
    gctx.fillStyle = PAT.marsh;
    const r = rand(5);
    for (let i = 1; i < RIVER.length; i++) {
      const [x, z] = RIVER[i];
      if (x < 3900 || x > 4900) continue;
      for (let k = 0; k < 5; k++) {
        const side = k % 2 ? 1 : -1, d = 10 + r() * 40;
        gctx.beginPath(); gctx.ellipse(x + (r() - .5) * 40, z + side * d, 16 + r() * 24, 10 + r() * 14, r() * 3, 0, 6.3); gctx.fill();
      }
    }
    gctx.globalAlpha = 1;
  }
  // 用水
  if (state.chisui >= 70) {
    gctx.globalAlpha = clamp((state.chisui - 70) / 15, 0, 1);
    for (const [w, color] of [[4.6, '#6c6848'], [2.4, '#41595a']]) {
      gctx.strokeStyle = color; gctx.lineWidth = w; gctx.lineCap = 'round'; gctx.lineJoin = 'round';
      for (const c of CANALS) { gctx.beginPath(); c.forEach(([x, z], i) => i ? gctx.lineTo(x, z) : gctx.moveTo(x, z)); gctx.stroke(); }
    }
    gctx.globalAlpha = 1;
  }
  // 城の敷地
  const st = state.castle;
  if (st >= 2) { gctx.fillStyle = PAT.yard; gctx.fillRect(CX - 158, CZ - 148, 316, 296); }
  gctx.fillStyle = st === 0 ? PAT.earth : PAT.gravel;
  const [ix, iz] = st === 0 ? [62, 52] : [92, 82];
  gctx.fillRect(CX - ix, CZ - iz, ix * 2, iz * 2);
  // 屋敷・町家の敷地
  for (const [kind, pad] of [['machiya', 2], ['kura', 1.5], ['rkura', 2], ['buke', 1], ['noka', 6], ['stall', 1]]) {
    const b = builds[kind];
    for (let i = 0; i < b.n; i++) {
      const l = b.list[i];
      if (kind === 'stall' && !l.burnt) continue;
      gctx.fillStyle = l.burnt ? PAT.burnt : PAT.earth;
      const w = (kind === 'buke' ? 26 : kind === 'noka' ? 10 : 6 * l.sx) + pad * 2, d = (kind === 'buke' ? 25 : kind === 'noka' ? 7 : 11 * l.sz) + pad * 2;
      gctx.save(); gctx.translate(l.x, l.z); gctx.rotate(-l.ang); gctx.fillRect(-w / 2, -d / 2, w, d); gctx.restore();
    }
  }
  // 通り：家の建った通りだけ踏み固める
  gctx.strokeStyle = PAT.street; gctx.lineCap = 'butt';
  const open = openStreets();
  for (const [ax, az, bx, bz, w] of open) { gctx.lineWidth = w; gctx.beginPath(); gctx.moveTo(ax, az); gctx.lineTo(bx, bz); gctx.stroke(); }
  if (builds.stall.n > 0) { gctx.fillStyle = PAT.street; gctx.fillRect(MARKET.x0, MARKET.z0, MARKET.x1 - MARKET.x0, MARKET.z1 - MARKET.z0); }
  if (state.minchu >= 50) { gctx.fillStyle = PAT.gravel; gctx.fillRect(TEMPLE.x - 49, TEMPLE.z - 39, 98, 78); }
  groundTex.needsUpdate = true;
}
function openStreets() {
  const out = [];
  const ez = castle.extent[state.castle][1];
  out.push([CX, CZ - ez, CX, riverZ(CX) + 22, 9]);
  for (const [ax, az, bx, bz, type] of STREETS) {
    if (type !== 'm') { // 武家地の通り
      if (state.castle < 1 || (type === 1 && state.castle < 2)) continue;
      out.push([ax, az, bx, bz, 7]); continue;
    }
    // 町人地：建った家の範囲まで
    let lo = Infinity, hi = -Infinity;
    const b = builds.machiya;
    for (let i = 0; i < b.n; i++) {
      const l = b.list[i];
      if (ax === bx && Math.abs(l.x - ax) < 14) { lo = Math.min(lo, l.z); hi = Math.max(hi, l.z); }
      if (az === bz && Math.abs(l.z - az) < 14) { lo = Math.min(lo, l.x); hi = Math.max(hi, l.x); }
    }
    if (lo > hi) continue;
    if (ax === bx) out.push([ax, Math.min(az, hi + 6), ax, Math.max(bz, lo - 6), 8]);
    else out.push([Math.max(ax, lo - 6), az, Math.min(bx, hi + 6), az, 8]);
  }
  return out;
}

// ───────────────── 人の往来 ─────────────────
const walkers = (() => {
  const MAX = 900;
  const mesh = new THREE.InstancedMesh(SHAPES.person, MAT, MAX);
  mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true;
  const r = rand(33), col = new THREE.Color(), pal = ['#2f3f62', '#5a4a3a', '#6b6a66', '#8a6a3a', '#3f4f3f', '#7a3a2a', '#c8bfa8'];
  const list = [];
  for (let i = 0; i < MAX; i++) { list.push({ seg: null, t: r(), v: (0.9 + r() * 0.7) * (r() < .5 ? 1 : -1), off: (r() - .5) * 5 }); mesh.setColorAt(i, col.set(pal[Math.floor(r() * pal.length)])); }
  scene.add(mesh);
  return { mesh, list, segs: [], n: 0 };
})();
function assignWalkers() {
  const segs = openStreets().map(([ax, az, bx, bz]) => ({ ax, az, bx, bz, len: Math.hypot(bx - ax, bz - az) })).filter((s) => s.len > 20);
  walkers.segs = segs;
  const total = segs.reduce((a, s) => a + s.len, 0);
  const n = siege.on ? 0 : Math.min(walkers.list.length, Math.round(30 + state.shogyo * 4.5 + state.minchu * 2.2));
  const r = rand(55);
  walkers.list.forEach((w, i) => {
    let k = r() * total, j = 0;
    while (j < segs.length - 1 && k > segs[j].len) { k -= segs[j].len; j++; }
    w.seg = segs[j]; w.t = r();
  });
  walkers.n = segs.length ? n : 0;
  walkers.mesh.count = walkers.n;
}
function stepWalkers(dt, t) {
  const m = walkers.mesh;
  for (let i = 0; i < walkers.n; i++) {
    const w = walkers.list[i], s = w.seg;
    if (!s) continue;
    w.t += w.v * dt / s.len;
    if (w.t > 1 || w.t < 0) { w.v = -w.v; w.t = clamp(w.t, 0, 1); }
    const ux = (s.bx - s.ax) / s.len, uz = (s.bz - s.az) / s.len;
    const x = s.ax + (s.bx - s.ax) * w.t - uz * w.off, z = s.az + (s.bz - s.az) * w.t + ux * w.off;
    dummy.position.set(x, heightAt(x, z) + Math.abs(Math.sin(t * 7 + i)) * 0.06, z);
    dummy.rotation.set(0, Math.atan2(ux * Math.sign(w.v), uz * Math.sign(w.v)), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
}

// ───────────────── 土煙・炊煙・鉄砲の煙 ─────────────────
const puffs = (() => {
  const N = 3000;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), info = new Float32Array(N * 4), col = new Float32Array(N * 4);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4)); // birth, life, size0, size1
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
  for (let i = 0; i < N; i++) info[i * 4] = -1e9;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: innerHeight } },
    vertexShader: `attribute vec3 aVel; attribute vec4 aInfo; attribute vec4 aCol; uniform float uTime, uScale; varying float vA; varying vec3 vC;
      void main(){ float age = uTime - aInfo.x; float k = clamp(age / aInfo.y, 0., 1.);
        vec3 p = position + aVel * age * (1. - .45 * k);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float sz = mix(aInfo.z, aInfo.w, sqrt(k));
        gl_PointSize = (age < 0. || k >= 1.) ? 0. : sz * uScale / -mv.z;
        vA = (1. - k) * smoothstep(0., .08, k) * aCol.a; vC = aCol.rgb; }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d,d) * 4.; if (r > 1.) discard; gl_FragColor = vec4(vC, vA * exp(-r * 3.)); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  scene.add(pts);
  return { g, m, pos, vel, info, col, N, head: 0 };
})();
function puff(x, y, z, vx, vy, vz, birth, life, s0, s1, c) {
  const p = puffs, i = p.head; p.head = (i + 1) % p.N;
  p.pos.set([x, y, z], i * 3); p.vel.set([vx, vy, vz], i * 3); p.info.set([birth, life, s0, s1], i * 4); p.col.set(c, i * 4);
  p.dirty = true;
}
const DUST = [0.58, 0.51, 0.41, .4], SMOKE = [0.74, 0.75, 0.76, .26], GUN = [0.88, 0.88, 0.87, .5], FIRE = [1, 0.5, 0.16, .9], BLACK = [0.2, 0.18, 0.17, .45];
function dustAt(x, y, z, t, n) { for (let k = 0; k < n; k++) puff(x + (Math.random() - .5) * 6, y + 1, z + (Math.random() - .5) * 6, (Math.random() - .5) * 3, 1 + Math.random() * 2, (Math.random() - .5) * 3, t + Math.random() * .2, 1.6, 4, 12, DUST); }

// ───────────────── 状態と内政 ─────────────────
const PRESETS = [
  { koku: 5, shogyo: 12, chisui: 15, minchu: 42, castle: 0 },
  { koku: 11, shogyo: 52, chisui: 48, minchu: 62, castle: 1 },
  { koku: 20, shogyo: 100, chisui: 88, minchu: 92, castle: 2 },
];
const state = { ...PRESETS[1], gold: 1500, season: 0, year: 3, used: 0, marshA: 1 };
const SEASONS = ['春', '夏', '秋', '冬'];
const YEARS = ['元', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const devFrac = () => clamp((state.koku - 4) / 16, 0, 1);
const castleShown = [-1];
function apply(animate) {
  const changed = {};
  // 田：区画の原野が消える
  const nDev = Math.round(devFrac() * CELLS.length);
  CELLS.forEach((c, i) => { c.target = i < nDev ? 0 : 1; if (!animate) c.a = c.target; });
  const wildBushes = bushes.list.filter((b) => b.ci >= nDev).length;
  bushes.mesh.count = wildBushes;
  changed.fields = CELLS.slice(Math.max(0, prevDev), nDev);
  prevDev = nDev;
  // 町家・蔵・市・河岸・舟
  const sh = state.shogyo / 100;
  changed.machiya = setCount('machiya', builds.machiya.list.length * Math.min(1, sh * 1.02), animate);
  setCount('kura', builds.kura.list.length * clamp((sh - 0.15) / 0.85, 0, 1), animate);
  changed.stall = setCount('stall', builds.stall.list.length * clamp((state.shogyo - 38) / 50, 0, 1), animate);
  setCount('rkura', builds.rkura.list.length * clamp((state.shogyo - 66) / 30, 0, 1), animate);
  setCount('boat', state.shogyo >= 70 ? 3 + (builds.boat.list.length - 3) * clamp((state.shogyo - 70) / 28, 0, 1) : 1, animate);
  port.visible = state.shogyo >= 70;
  // 武家屋敷は城の段階で、村は開墾で
  const bk = builds.buke.list;
  setCount('buke', state.castle === 0 ? 0 : state.castle === 1 ? bk.filter((l) => l.pr < 1000).length : bk.length, animate);
  setCount('noka', 10 + (builds.noka.list.length - 10) * devFrac(), animate);
  // 寺
  temple.visible = state.minchu >= 50;
  temple.userData.pagoda.visible = state.minchu >= 75;
  // 堤
  leveeTarget = state.chisui >= 40 ? clamp(0.55 + (state.chisui - 40) / 100, 0, 1) : 0;
  if (!animate) levee.set(leveeTarget);
  // 城
  if (castleShown[0] !== state.castle) {
    castle.groups.forEach((g, i) => {
      const on = i === state.castle || (i === 1 && state.castle === 2);
      if (on && !g.visible) { g.visible = true; g.userData.born = animate ? clock.elapsedTime : -99; }
      if (!on) g.visible = false;
    });
    castleShown[0] = state.castle;
  }
  paintGround();
  assignWalkers();
  updateHud();
  const r = rand(state.shogyo * 31 + state.koku * 7);
  smokeSrc = [];
  for (const b of [builds.machiya, builds.noka, builds.buke]) for (let k = 0; k < 6 && b.n; k++) smokeSrc.push(b.list[Math.floor(r() * b.n)]);
  return changed;
}
let prevDev = 0, leveeTarget = 0, smokeSrc = [];

const CMDS = {
  kaikon: { cost: 80, can: () => state.koku < 20, run() { state.koku = Math.min(20, state.koku + 1.5); }, focus: 'fields', msg: (o) => `${o}が原野を拓いた。新しい田が見える。石高 ${state.koku.toFixed(1)}万石` },
  shogyo: { cost: 100, can: () => state.shogyo < 100, run() { state.shogyo = Math.min(100, state.shogyo + 12); }, focus: 'town', msg: (o) => `${o}が町割りを広げ、町家が建ち並んだ。商業 ${state.shogyo}` + (state.shogyo >= 70 ? '。河岸に舟着場ができた' : state.shogyo >= 40 ? '。大手道の先に市が立つ' : '') },
  chisui: { cost: 120, can: () => state.chisui < 100, run() { state.chisui = Math.min(100, state.chisui + 18); }, focus: 'river', msg: (o) => `${o}が川に堤を築いた。治水 ${state.chisui}` + (state.chisui >= 70 ? '。田に用水が通った' : '') },
  hodokoshi: { cost: 60, can: () => state.minchu < 100, run() { state.minchu = Math.min(100, state.minchu + 14); }, focus: 'temple', msg: (o) => `${o}が施しを行い、寺に人が集まる。民忠 ${state.minchu}` },
  chikujo: { cost: 300, can: () => state.castle < 2, run() { state.castle++; }, focus: 'castle', msg: (o) => state.castle === 1 ? `${o}の普請で、石垣と堀を備えた平城が成った` : `${o}の普請で、五重の天守が上がった` },
};
const OFFICERS = { kaikon: '柴田勝家', shogyo: '丹羽長秀', chisui: '木下藤吉郎', hodokoshi: '村井貞勝', chikujo: '丹羽長秀' };
function command(key) {
  const c = CMDS[key];
  if (siege.on || !c.can()) return;
  if (state.used >= 3) { log('この手番の命令は使い切った。「手番を終える」で季節が進む'); return; }
  if (state.gold < c.cost) { log(`金が足りない（${c.cost} 必要）`); return; }
  state.gold -= c.cost; state.used++;
  const before = { ...state };
  c.run();
  const ch = apply(true);
  flashStats(before);
  log(c.msg(OFFICERS[key]));
  focusOn(c.focus, ch);
}
function endTurn() {
  if (siege.on) return;
  state.season = (state.season + 1) % 4;
  if (state.season === 0) state.year++;
  const before = { ...state };
  const income = Math.round(120 + state.shogyo * 6 + (state.season === 2 ? state.koku * 45 : 0));
  state.gold += income;
  state.used = 0;
  updateHud();
  flashStats(before);
  log(`${SEASONS[state.season]}になった。金 +${income}` + (state.season === 2 ? '（秋の年貢を含む）' : ''));
}
function setPreset(k) {
  Object.assign(state, PRESETS[k]);
  apply(true);
  log(['創業期：柵の砦と村。川べりは湿地のまま', '発展期：堀と石垣の平城、大手道に町家と市', '最盛期：五重の天守、碁盤の町、河岸に蔵と舟、用水の通った田'][k]);
  flyTo(VIEWS.home, 2.2);
}

// ───────────────── 画面（HUD） ─────────────────
const $ = (id) => document.getElementById(id);
function updateHud() {
  $('season').textContent = `永禄${YEARS[state.year - 1] || state.year}年 ${SEASONS[state.season]}`;
  $('sKoku').textContent = state.koku.toFixed(1) + '万石';
  $('sShogyo').textContent = state.shogyo;
  $('sChisui').textContent = state.chisui;
  $('sMinchu').textContent = state.minchu;
  $('sCastle').textContent = ['砦', '平城', '天守'][state.castle];
  $('sGold').textContent = state.gold.toLocaleString();
  $('left').textContent = `${state.used} / 3`;
  document.querySelectorAll('[data-cmd]').forEach((b) => { b.disabled = !CMDS[b.dataset.cmd].can() || state.used >= 3; });
}
function flashStats(before) {
  for (const [k, id] of [['koku', 'sKoku'], ['shogyo', 'sShogyo'], ['chisui', 'sChisui'], ['minchu', 'sMinchu'], ['castle', 'sCastle'], ['gold', 'sGold']]) {
    if (state[k] > before[k]) { const e = $(id); e.classList.add('up'); setTimeout(() => e.classList.remove('up'), 1600); }
  }
}
function log(text) {
  const ol = $('log'), li = document.createElement('li');
  li.textContent = text;
  ol.appendChild(li);
  while (ol.children.length > 3) ol.firstElementChild.remove();
}
document.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => command(b.dataset.cmd)));
document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => setPreset(+b.dataset.preset)));
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
}));
$('endTurn').addEventListener('click', endTurn);

// 3D の上に付ける名札
const TAGS = [
  { text: () => ['砦', '清洲城（平城）', '清洲城 天守'][state.castle], c: '#2b2620', p: () => [CX + (state.castle === 2 ? 30 : 18), H0 + [14, 16, 46][state.castle], CZ + (state.castle === 2 ? -22 : -20)], on: () => true },
  { text: () => '市', c: '#4d5866', p: () => [CX + 20, H0 + 6, -1150], on: () => builds.stall.n > 0 },
  { text: () => '舟着場・河岸の蔵', c: '#4d5866', p: () => [PORT.x, H0 + 8, riverZ(PORT.x) + 10], on: () => state.shogyo >= 70 },
  { text: () => '町人地', c: '#4d5866', p: () => [CX + 110, H0 + 10, -1020], on: () => builds.machiya.n > 20 },
  { text: () => state.minchu >= 75 ? '寺（五重塔）' : '寺', c: '#b3261c', p: () => [TEMPLE.x, H0 + 24, TEMPLE.z], on: () => state.minchu >= 50 },
  { text: () => state.chisui >= 40 ? '堤' : '堤のない川べり（湿地）', c: '#5f8590', p: () => [4520, H0 + 4, riverZ(4520) + 16], on: () => true },
  { text: () => '武家屋敷', c: '#6a5644', p: () => [CX - 213, H0 + 8, CZ + 40], on: () => builds.buke.n > 0 },
  { text: () => state.chisui >= 70 ? '田（用水）' : '田', c: '#8f7f4f', p: () => fieldTagPos, on: () => devFrac() > 0.05 },
  { text: () => '原野（未開墾）', c: '#6a6a40', p: () => wildTagPos, on: () => devFrac() < 0.97 },
];
let fieldTagPos = [3700, H0, -700], wildTagPos = [3500, H0, -300];
function updateTagAnchors() {
  const nDev = Math.round(devFrac() * CELLS.length);
  const dev = CELLS.slice(Math.max(0, nDev - 12), nDev), wild = CELLS.slice(nDev, nDev + 40);
  const pick = (cs) => { const c = cs.reduce((b, c) => (!b || c.x < b.x ? c : b), null); return c ? [c.x, heightAt(c.x, c.z) + 3, c.z] : null; };
  fieldTagPos = pick(dev) || fieldTagPos;
  wildTagPos = pick(wild.filter((c) => c.z > -900)) || pick(wild) || wildTagPos;
}
const tagEls = TAGS.map((t) => { const e = document.createElement('div'); e.className = 'tag'; e.style.setProperty('--c', t.c); $('tags').appendChild(e); return e; });
const v3 = new THREE.Vector3();
function updateTags() {
  const showTags = !siege.on && !mapOpen;
  TAGS.forEach((t, i) => {
    const e = tagEls[i];
    if (!showTags || !t.on()) { e.style.display = 'none'; return; }
    v3.set(...t.p()).project(camera);
    const dist = camera.position.distanceTo(new THREE.Vector3(...t.p()));
    if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05 || dist > 2600) { e.style.display = 'none'; return; }
    e.style.display = '';
    e.textContent = t.text();
    const sc = clamp(900 / dist, 0.75, 1.1);
    e.style.transform = `translate(${(v3.x * .5 + .5) * innerWidth}px, ${(-v3.y * .5 + .5) * innerHeight - 24}px) scale(${sc})`;
  });
}

// ───────────────── カメラ ─────────────────
const VIEWS = {
  home: { t: [CX - 40, H0, CZ - 280], d: 1150, pitch: 0.52, yaw: 0.62 },
  castle: { t: [CX + 20, H0 + 10, CZ - 30], d: 420, pitch: 0.42, yaw: 0.5 },
  town: { t: [CX + 40, H0, -1040], d: 380, pitch: 0.5, yaw: 0.35 },
  river: { t: [4420, H0, -1250], d: 420, pitch: 0.42, yaw: 0.9 },
  temple: { t: [TEMPLE.x, H0, TEMPLE.z], d: 260, pitch: 0.46, yaw: 0.7 },
};
const fly = { on: false };
function viewPose(v) {
  const t = new THREE.Vector3(...v.t);
  const h = v.d * Math.cos(v.pitch);
  return { target: t, pos: new THREE.Vector3(t.x + Math.sin(v.yaw) * h, t.y + v.d * Math.sin(v.pitch), t.z - Math.cos(v.yaw) * h) };
}
function flyTo(v, dur = 1.8) {
  const p = viewPose(v);
  Object.assign(fly, { on: true, t0: clock.elapsedTime, dur, p0: camera.position.clone(), q0: controls.target.clone(), p1: p.pos, q1: p.target });
}
function focusOn(kind, ch) {
  if (kind === 'fields' && ch.fields.length) {
    const cx = ch.fields.reduce((a, c) => a + c.x, 0) / ch.fields.length, cz = ch.fields.reduce((a, c) => a + c.z, 0) / ch.fields.length;
    const yaw = Math.atan2(cx - CX, -(cz - CZ));
    flyTo({ t: [cx, heightAt(cx, cz), cz], d: 520, pitch: 0.55, yaw: yaw + 0.3 });
  } else if (kind === 'town' && ch.machiya.length) {
    const ls = ch.machiya, x = ls.reduce((a, l) => a + l.x, 0) / ls.length, z = ls.reduce((a, l) => a + l.z, 0) / ls.length;
    const spread = Math.max(...ls.map((l) => Math.hypot(l.x - x, l.z - z)));
    flyTo({ t: [x, heightAt(x, z), z], d: clamp(220 + spread * 1.6, 260, 700), pitch: 0.5, yaw: 0.45 });
  } else flyTo(VIEWS[kind] || VIEWS.home);
  updateTagAnchors();
}
function stepFly(t) {
  if (!fly.on) return;
  const k = clamp((t - fly.t0) / fly.dur, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  camera.position.lerpVectors(fly.p0, fly.p1, e);
  // 遠い移動は途中で少し持ち上げる
  camera.position.y += Math.sin(Math.PI * e) * Math.min(400, fly.p0.distanceTo(fly.p1) * 0.25);
  controls.target.lerpVectors(fly.q0, fly.q1, e);
  if (k >= 1) fly.on = false;
}
renderer.domElement.addEventListener('pointerdown', () => { fly.on = false; });
renderer.domElement.addEventListener('wheel', () => { fly.on = false; }, { passive: true });

// ───────────────── 籠城 ─────────────────
const siege = { on: false, blocks: [], army: null, flags: null, gateHp: [] };
{
  const MAXS = 2600, mesh = new THREE.InstancedMesh(SHAPES.soldier, MAT, MAXS);
  mesh.count = 0; mesh.castShadow = true; mesh.frustumCulled = false;
  scene.add(mesh);
  siege.army = mesh;
  const pole = new THREE.InstancedMesh(FLAG_GEO.pole, MAT, 120), cloth = new THREE.InstancedMesh(FLAG_GEO.cloth, FLAG_MAT, 120);
  pole.count = cloth.count = 0; pole.frustumCulled = cloth.frustumCulled = false;
  scene.add(pole, cloth);
  siege.flags = { pole, cloth };
}
function layoutSiege() {
  const [ex, ez] = castle.extent[state.castle];
  const blocks = [];
  // 北（大手）に三列、東西に二つずつ。城に向く。
  for (let row = 0; row < 3; row++) for (let k = -2; k <= 2; k++) {
    if (row === 0 && k === 0) continue;
    blocks.push({ x: CX + k * 46 + (row % 2) * 12, z: CZ - ez - 42 - row * 34, face: 0, front: row === 0 });
  }
  blocks.push({ x: CX, z: CZ - ez - 30, face: 0, front: true, ram: true });
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) blocks.push({ x: CX + s * (ex + 46), z: CZ + k * 60, face: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  siege.blocks = blocks;
  const r = rand(4), c = new THREE.Color();
  let n = 0, f = 0;
  for (const b of blocks) {
    b.i0 = n;
    const fx = Math.sin(b.face) * 1, fz = Math.cos(b.face) * 1; // 前方 (+z 回転)
    for (let row = 0; row < 8; row++) for (let col = 0; col < 12; col++) {
      const lx = (col - 5.5) * 1.8 + (r() - .5) * .5, lz = -(row) * 1.9 + (r() - .5) * .5;
      const x = b.x + lx * Math.cos(b.face) + lz * Math.sin(b.face), z = b.z - lx * Math.sin(b.face) + lz * Math.cos(b.face);
      dummy.position.set(x, heightAt(x, z), z); dummy.rotation.set(0, b.face, 0); dummy.scale.setScalar(1.25); dummy.updateMatrix();
      siege.army.setMatrixAt(n, dummy.matrix);
      siege.army.setColorAt(n, c.set(r() < .9 ? '#6a3f8a' : '#3a2a4a'));
      n++;
    }
    b.n = n - b.i0;
    for (let k = 0; k < 3; k++) {
      const lx = (k - 1) * 7, lz = -17;
      const x = b.x + lx * Math.cos(b.face) + lz * Math.sin(b.face), z = b.z - lx * Math.sin(b.face) + lz * Math.cos(b.face);
      dummy.position.set(x, heightAt(x, z), z); dummy.rotation.set(0, b.face, 0); dummy.scale.setScalar(1.3); dummy.updateMatrix();
      siege.flags.pole.setMatrixAt(f, dummy.matrix); siege.flags.cloth.setMatrixAt(f, dummy.matrix); siege.flags.cloth.setColorAt(f, c.set(k === 1 ? '#e8e2d0' : '#6a3f8a'));
      f++;
    }
  }
  siege.army.count = n; siege.army.instanceMatrix.needsUpdate = true; siege.army.instanceColor.needsUpdate = true;
  siege.flags.pole.count = siege.flags.cloth.count = f;
  for (const m of [siege.flags.pole, siege.flags.cloth]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  siege.base = Float32Array.from(siege.army.instanceMatrix.array);
  burnTown(true);
  siege.advance = 0; siege.charge = -1;
  const names = state.castle === 0 ? ['柵の門', '物見櫓'] : state.castle === 1 ? ['大手門', '本丸'] : ['二の丸大手門', '搦手門', '本丸大手門', '本丸'];
  siege.gateHp = names.map((nm, i) => ({ nm, hp: i === 0 ? 72 : 100 }));
  drawGates();
  $('gHei').textContent = (600 + state.castle * 700 + Math.round(state.minchu * 8)).toLocaleString();
  $('gKome').textContent = Math.round(12 + state.koku * 3.2) + '日';
  $('gShiki').textContent = Math.round(50 + state.minchu * 0.4);
}
// 寄せ手の陣地と城の前の町を焼き払う。城下へ戻ると建て直す。
function burnTown(on) {
  const [, ez] = castle.extent[state.castle];
  const inBlock = (x, z) => siege.blocks.some((b) => {
    const dx = x - b.x, dz = z - b.z, c = Math.cos(b.face), s = Math.sin(b.face);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < 24 && lz > -32 && lz < 16;
  });
  siege.fires = [];
  for (const kind of ['machiya', 'kura', 'stall', 'rkura', 'buke']) {
    const b = builds[kind];
    for (let i = 0; i < b.n; i++) {
      const l = b.list[i];
      const hit = on && (inBlock(l.x, l.z) || (kind !== 'buke' && Math.abs(l.x - CX) < 150 && l.z > CZ - ez - 150));
      if (hit) { l.burnt = true; placeLot(b, i, 0.001); if (Math.random() < 0.12) siege.fires.push(l); }
      else if (l.burnt) { l.burnt = false; placeLot(b, i, 1); }
    }
    b.mesh.instanceMatrix.needsUpdate = true;
  }
  paintGround();
}
function drawGates() {
  const g = $('gates');
  g.replaceChildren(...siege.gateHp.flatMap(({ nm, hp }) => {
    const a = document.createElement('span'); a.textContent = nm;
    const i = document.createElement('i'), u = document.createElement('u'); u.style.width = hp + '%'; if (hp < 40) u.className = 'low'; i.appendChild(u);
    const v = document.createElement('span'); v.className = 'v'; v.textContent = hp;
    return [a, i, v];
  }));
}
function enterSiege() {
  siege.on = true;
  layoutSiege();
  walkers.mesh.count = 0;
  $('cmd').hidden = true; $('siege').hidden = false;
  const [, ez] = castle.extent[state.castle];
  flyTo({ t: [CX + 4, H0 + 6, CZ - ez + 8], d: 175, pitch: 0.2, yaw: 0.42 }, 2.4);
  log('今川勢が城下に攻め寄せた。町人を城に入れ、門を閉ざす');
}
function leaveSiege() {
  siege.on = false;
  siege.army.count = 0; siege.flags.pole.count = siege.flags.cloth.count = 0;
  burnTown(false);
  $('cmd').hidden = false; $('siege').hidden = true;
  assignWalkers();
  flyTo(VIEWS.home, 2.2);
  log('寄せ手が退いた。城下に人が戻る');
}
$('siegeBtn').addEventListener('click', enterSiege);
$('leaveSiege').addEventListener('click', leaveSiege);
$('assault').addEventListener('click', () => { if (siege.charge < 0) { siege.charge = clock.elapsedTime; log('寄せ手が大手門へ取りついた。櫓から鉄砲が鳴る'); } });
function stepSiege(t) {
  if (!siege.on) return;
  for (let k = 0; k < 2; k++) {
    const l = siege.fires[Math.floor(Math.random() * siege.fires.length)];
    if (!l) break;
    puff(l.x + (Math.random() - .5) * 5, l.y + 0.5, l.z + (Math.random() - .5) * 5, 0, 2.5, 0, t, 1.1, 2, 4, FIRE);
    if (Math.random() < .5) puff(l.x, l.y + 3, l.z, 1.2, 3.2, 0.5, t, 14, 4, 26, BLACK);
  }
  const [, ez] = castle.extent[state.castle];
  // 前列の鉄砲と城からの応射
  if (Math.random() < (siege.charge >= 0 ? 0.5 : 0.12)) {
    const b = siege.blocks.filter((b) => b.front)[Math.floor(Math.random() * 6)];
    if (b) puff(b.x + (Math.random() - .5) * 20, heightAt(b.x, b.z) + 1.6, b.z + 2 + siege.advance, (Math.random() - .5), 1.2, 2, t, 3.5, 2.5, 10, GUN);
  }
  if (Math.random() < (siege.charge >= 0 ? 0.4 : 0.1) && state.castle > 0) {
    const x = CX + (Math.random() - .5) * 150;
    puff(x, H0 + (state.castle === 2 ? 7 : 8.5), CZ - (state.castle === 2 ? 148 : 82) - 1.5, 0, 0.8, -1.5, t, 3.5, 2.5, 10, GUN);
  }
  if (siege.charge >= 0) {
    const k = clamp((t - siege.charge) / 5, 0, 1);
    const adv = 22 * Math.sin(Math.PI * k);
    if (Math.abs(adv - siege.advance) > 0.05) {
      siege.advance = adv;
      const arr = siege.army.instanceMatrix.array;
      for (const b of siege.blocks) if (b.front) for (let i = b.i0; i < b.i0 + b.n; i++) arr[i * 16 + 14] = siege.base[i * 16 + 14] + adv;
      siege.army.instanceMatrix.needsUpdate = true;
    }
    if (k >= 1) {
      siege.charge = -1; siege.advance = 0;
      siege.gateHp[0].hp = Math.max(0, siege.gateHp[0].hp - 18);
      drawGates();
      log(siege.gateHp[0].hp > 0 ? `${siege.gateHp[0].nm}は持ちこたえた（耐久 ${siege.gateHp[0].hp}）` : `${siege.gateHp[0].nm}が破られた。一つ内側の曲輪で戦う`);
    }
  }
  void ez;
}

// ───────────────── 天下図 ─────────────────
let mapOpen = false;
function openMap() { mapOpen = true; $('map').hidden = false; requestAnimationFrame(() => $('map').classList.remove('out')); }
function enterTown() {
  if (!mapOpen) return;
  mapOpen = false;
  $('map').classList.add('out');
  setTimeout(() => { $('map').hidden = true; }, 900);
  camera.position.set(CX + 900, 4200, CZ - 3200); controls.target.set(CX, H0, CZ - 300);
  flyTo(VIEWS.home, 3.2);
  log('尾張国の手番。清洲の城下で評定を開く');
}
$('mapBtn').addEventListener('click', () => { if (siege.on) leaveSiege(); openMap(); });
$('enter').addEventListener('click', enterTown);
$('owari').addEventListener('click', (e) => { e.preventDefault(); enterTown(); });

// ───────────────── 起動と描画ループ ─────────────────
const clock = new THREE.Clock();
const waits = new Set(['trees']);
function ready(k) {
  waits.delete(k);
  if (waits.size) return;
  $('loading').classList.add('done');
  window.__ready = true;
}
{
  const p = Q.get('preset');
  if (p !== null) Object.assign(state, PRESETS[+p]);
  apply(false);
  levee.set(leveeTarget);
  updateTagAnchors();
  const home = viewPose(VIEWS.home);
  camera.position.copy(home.pos); controls.target.copy(home.target);
  const vw = Q.get('view');
  if (vw) { const v = vw.split(',').map(Number); const pose = viewPose(VIEWS[vw] || { t: [v[0], heightAt(v[0], v[1]), v[1]], d: v[2], pitch: v[3], yaw: v[4] }); camera.position.copy(pose.pos); controls.target.copy(pose.target); }
  const cam = Q.get('cam');
  if (cam) { const v = cam.split(',').map(Number); camera.position.set(v[0], v[1], v[2]); controls.target.set(v[3], v[4], v[5]); }
  if (Q.get('map') !== '0' && !cam && !vw) openMap(); else log('尾張国の手番。清洲の城下で評定を開く');
  if (Q.get('mode') === 'siege') { mapOpen = false; $('map').hidden = true; enterSiege(); fly.dur = 0.01; }
}
let lastPaint = 0, fps = 0, frames = 0, fpsT = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
  windU.value = t;
  puffs.m.uniforms.uTime.value = t;
  puffs.m.uniforms.uScale.value = renderer.getPixelRatio() * innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
  if (puffs.dirty) { for (const a of ['position', 'aVel', 'aInfo', 'aCol']) puffs.g.attributes[a].needsUpdate = true; puffs.dirty = false; }
  stepFly(t);
  controls.update();
  animateBuilds(t);
  // 城の立ち上がり
  for (const g of castle.groups) if (g.visible) {
    const age = t - (g.userData.born ?? -99);
    g.scale.y = age > 1.4 ? 1 : Math.max(0.001, easeBack(clamp(age / 1.3, 0, 1)));
    if (age >= 0 && age < 1.3 && Math.random() < 0.6) dustAt(CX + (Math.random() - .5) * 200, H0, CZ + (Math.random() - .5) * 180, t, 2);
  }
  // 堤と原野のなめらかな変化
  if (Math.abs(levee.k - leveeTarget) > 1e-3) levee.set(levee.k + clamp(leveeTarget - levee.k, -dt * 0.7, dt * 0.7));
  let fading = false;
  for (const c of CELLS) if (c.a !== c.target) {
    c.a = c.target > c.a ? Math.min(c.target, c.a + dt * 0.8) : Math.max(c.target, c.a - dt * 0.8);
    fading = true;
    if (c.target === 0 && Math.random() < 0.02) dustAt(c.x, heightAt(c.x, c.z), c.z, t, 2);
  }
  const marshT = state.chisui >= 45 ? 0 : 1;
  if (state.marshA !== marshT) { state.marshA = marshT > state.marshA ? Math.min(1, state.marshA + dt * .6) : Math.max(0, state.marshA - dt * .6); fading = true; }
  if (fading && t - lastPaint > 0.12) { paintGround(); lastPaint = t; }
  // 炊煙：建った家から少しずつ
  if (!siege.on && smokeSrc.length && Math.random() < 0.6) {
    const l = smokeSrc[Math.floor(Math.random() * smokeSrc.length)];
    puff(l.x + (Math.random() - .5), l.y + 7, l.z + (Math.random() - .5), 0.7, 1.3, 0.3, t, 10, 2.5, 14, SMOKE);
  }
  stepWalkers(dt, t);
  stepSiege(t);
  if (updateStubble) { const p = camera.position; if (!inCore(p.x, p.z, 60)) updateStubble(p.x, p.y, p.z); }
  renderer.render(scene, camera);
  updateTags();
  frames++; if (t - fpsT > 1) { fps = frames / (t - fpsT); frames = 0; fpsT = t; window.__fps = fps; }
});
