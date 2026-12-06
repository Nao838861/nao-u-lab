// 尾張一国の3D地図：地形・地表・森・村・橋・土地利用の格子表示・カメラ・名札。
// 城と城下は castles.js、兵は army.js が受け持つ。
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { applyGround, groundWarp } from './ground.js';
import { part, box, gable, hip, MAT, SHAPES, rand, clamp, smooth, mergeGeometries, tintMaterial, windU } from './shapes.js';

export const META = window.OW_META, GEO = window.OW_GEO;
export const { SX, SZ, DW, DH } = META;
// 街道は実際（幅2〜3間）より太く描く：数千人の行軍が列を組める幅（11〜17m）。行軍の列の数もこの幅から決まる。橋は細いまま
for (const r of GEO.roads) r.w = Math.round(r.w * 2.86);
const Q = new URLSearchParams(location.search);

// ───────── 標高 ─────────
export const DEM = (() => {
  const bin = atob(window.OW_DEM);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const i16 = new Int16Array(u8.buffer);
  const f = new Float32Array(i16.length);
  for (let i = 0; i < f.length; i++) f[i] = i16[i] / 10;
  return f;
})();
export function heightAt(x, z) {
  const u = clamp((x / SX + 0.5) * (DW - 1), 0, DW - 1.001), v = clamp((z / SZ + 0.5) * (DH - 1), 0, DH - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = DEM[j * DW + i], b = DEM[j * DW + i + 1], c = DEM[(j + 1) * DW + i], d = DEM[(j + 1) * DW + i + 1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}
// 城の敷地を均す（平城は中心の高さ、山城は頂の高さで頂部だけ）
export function flattenPad(cx, cz, rIn, rOut, level) {
  const H = level ?? heightAt(cx, cz);
  const i0 = Math.max(0, Math.floor(((cx - rOut) / SX + .5) * (DW - 1))), i1 = Math.min(DW - 1, Math.ceil(((cx + rOut) / SX + .5) * (DW - 1)));
  const j0 = Math.max(0, Math.floor(((cz - rOut) / SZ + .5) * (DH - 1))), j1 = Math.min(DH - 1, Math.ceil(((cz + rOut) / SZ + .5) * (DH - 1)));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = (i / (DW - 1) - .5) * SX, z = (j / (DH - 1) - .5) * SZ;
    const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
    const w = 1 - smooth(rIn, rOut, d);
    if (w > 0) DEM[j * DW + i] += (H - DEM[j * DW + i]) * w;
  }
  return H;
}

// ───────── 川・道の幾何 ─────────
export function segDist(x, z, pts) {
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1);
    const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (d < best) { best = d; bi = i - 1; bt = t; }
  }
  return { d: best, i: bi, t: bt };
}
export function riverDist(x, z) {
  let best = Infinity;
  for (const r of GEO.rivers) best = Math.min(best, segDist(x, z, r.pts).d - r.hw);
  return best;
}
function segX(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a[0] + t * r[0], z: a[1] + t * r[1], dir: Math.atan2(r[0], r[1]) };
}

// ───────── 描画の土台 ─────────
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc9d0cf, 0.000055);
export const camera = new THREE.PerspectiveCamera(38, 1, 2, 90000);
export let controls;
export function mount(el) {
  el.appendChild(renderer.domElement);
  controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minDistance = 6;
  controls.maxDistance = 26000;
  controls.screenSpacePanning = false;
  controls.zoomToCursor = true;
  const fit = () => {
    const w = el.clientWidth, h = el.clientHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  };
  new ResizeObserver(fit).observe(el);
  fit();
}
{
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x86a3c2) }, hor: { value: new THREE.Color(0xdfe0d8) } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 p; void main(){ float h = clamp(normalize(p).y*2.4,0.,1.); gl_FragColor = vec4(mix(hor, top, h),1.); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 32, 16), m);
  sky.renderOrder = -1;
  scene.add(sky);
  sky.onBeforeRender = () => sky.position.copy(camera.position);
}
// 初夏の午前の日差し。影は視点の周りだけ取る。
export const sun = new THREE.DirectionalLight(0xfff3df, 2.5);
const SUN_DIR = new THREE.Vector3(5200, 4600, 2400).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xc6d4e0, 0x5a5440, 1.15));
function placeSun(target, dist) {
  const r = clamp(dist * 0.9, 250, 2400);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 9000 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.copy(target).addScaledVector(SUN_DIR, 4000);
  sun.target.position.copy(target);
}

// ───────── 地形 ─────────
const loader = new THREE.TextureLoader();
export const grain = loader.load(window.GROUND_DETAIL);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
export let terrainGeo, terrain;
// 開発度：開墾の順番がこれより前の耕地を田として描く（後ろは原野）
export const devU = { value: 0.5 };
let devTween = null;
// 地表の素材の塗り分け表（土地利用格子 1マス=1画素）と、岸を出す水の距離場（6m）
const groundU = { splat: { value: null }, water: { value: null }, grain: { value: grain }, devU, flood: { value: 0 } };
// 台風の出水：川べりの低い田が泥水をかぶる（0〜1）
export function setFlood(v) { groundU.flood.value = v; }
let splatTex = null;
function loadWater() {
  const blank = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat);
  blank.needsUpdate = true;
  groundU.water.value = blank;
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, img.width, img.height).data, r = new Uint8Array(img.width * img.height);
    for (let i = 0; i < r.length; i++) r[i] = px[i * 4];
    const t = new THREE.DataTexture(r, img.width, img.height, THREE.RedFormat);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    groundU.water.value = t;
  };
  img.src = window.OW_WATER;
}
// 頂点・法線・UVは一枚の地形のまま共有し、描画する三角形の範囲だけを区画に分ける。
// 区画ごとの包囲球で視野外を除ける。国全体を見る時にも境界の縫い目はできない。
function terrainTiles(geo, material) {
  const group = new THREE.Group(), pos = geo.attributes.position;
  const src = geo.index.array, sorted = new src.constructor(src.length);
  const indices = new THREE.BufferAttribute(sorted, 1);
  const span = 128;
  let offset = 0;
  for (let z = 0; z < DH - 1; z += span) for (let x = 0; x < DW - 1; x += span) {
    const endX = Math.min(x + span, DW - 1), endZ = Math.min(z + span, DH - 1);
    const first = offset;
    let low = Infinity, high = -Infinity;
    for (let row = z; row <= endZ; row++) {
      for (let col = x; col <= endX; col++) {
        const h = pos.getY(row * DW + col);
        low = Math.min(low, h); high = Math.max(high, h);
      }
      if (row === endZ) break;
      const start = (row * (DW - 1) + x) * 6, length = (endX - x) * 6;
      sorted.set(src.subarray(start, start + length), offset);
      offset += length;
    }
    const tile = new THREE.BufferGeometry();
    for (const [key, attr] of Object.entries(geo.attributes)) tile.setAttribute(key, attr);
    tile.setIndex(indices); tile.setDrawRange(first, offset - first);
    tile.boundingBox = new THREE.Box3(
      new THREE.Vector3(pos.getX(z * DW + x), low, pos.getZ(z * DW + x)),
      new THREE.Vector3(pos.getX(endZ * DW + endX), high, pos.getZ(endZ * DW + endX)));
    tile.boundingSphere = tile.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(tile, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  geo.setIndex(indices);
  return group;
}
export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SX, SZ, DW - 1, DH - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, DEM[i]);
  geo.computeVertexNormals();
  terrainGeo = geo;
  grain.anisotropy = renderer.capabilities.getMaxAnisotropy();
  splatTex = new THREE.DataTexture(new Uint8Array(GRID.w * GRID.h * 4), GRID.w, GRID.h);
  splatTex.magFilter = splatTex.minFilter = THREE.NearestFilter;
  groundU.splat.value = splatTex;
  refreshGround();
  loadWater();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  applyGround(mat, groundU, { SX, SZ, cell: GRID.cell, gw: GRID.w, gh: GRID.h });
  terrain = terrainTiles(geo, mat);
  scene.add(terrain);
  // 地図の外：地図と重ならない四枚の板（重なると遠景で深度が競る）。外の国は暗く沈める。
  const outMat = new THREE.MeshLambertMaterial({ color: 0x46503c });
  const B = 60000;
  for (const [w, h, x, z] of [[SX + 2 * B, B, 0, -SZ / 2 - B / 2], [SX + 2 * B, B, 0, SZ / 2 + B / 2], [B, SZ, -SX / 2 - B / 2, 0], [B, SZ, SX / 2 + B / 2, 0]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), outMat);
    m.rotateX(-Math.PI / 2); m.position.set(x, -1, z);
    scene.add(m);
  }
}

// ───────── 樹木（視点の近くの区画だけ立てる） ─────────
export const EXTRA_TREES = []; // [x, z, 'c'|'b', scale]
const noTree = []; // [x, z, r] 城や町の中には植えない
export function clearTrees(x, z, r) { noTree.push([x, z, r]); }
const treeGeo = (() => {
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
  return {
    c: mergeGeometries([part(pineCrown, '#ffffff', 1, 0, 0, 0), part(new THREE.CylinderGeometry(0.25, 0.3, 2.5, 4), '#907860', 0, 0, 1.25, 0)]),
    b: mergeGeometries([part(leafCrown, '#ffffff', 1, 0, 5.8, 0), part(new THREE.CylinderGeometry(0.3, 0.35, 3.5, 4), '#907860', 0, 0, 1.75, 0)]),
  };
})();
const foliage = (() => {
  const m = tintMaterial();
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (shader) => {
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
  return m;
})();
const CH = 700, chunks = new Map();
let treesDirty = false;
// 木を植えてよい自然の素材（森・原）を返す。地表のシェーダと同じく、境目をうねらせた位置のマスを見る。
function natKindAt(x, z) {
  const i = gridIndex(x, z);
  if (i < 0) return -1;
  const k = shownKind(i);
  // 未開墾の耕地：台地の草山には松の疎林、村の間の草地には一本木
  if ((k === KIND.paddy || k === KIND.dry) && GRID.order[i] >= devU.value * 255) return GRID.wild[i] === 2 ? 'pine' : GRID.wild[i] === 0 ? KIND.wild : -1;
  if (k !== KIND.forest && k !== KIND.wild && k !== KIND.river) return -1;
  const [wx, wz] = groundWarp(x + SX / 2, z + SZ / 2);
  const wi = gridIndex(wx - SX / 2, wz - SZ / 2);
  const kw = wi < 0 ? k : shownKind(wi);
  if (kw === KIND.forest || kw === KIND.wild) return kw;
  return k === KIND.river ? -1 : (kw === KIND.paddy || kw === KIND.dry || kw === KIND.river || kw === KIND.reed) ? KIND.wild : -1;
}
// 川の中と道の上には立てない（隣に川・道のマスがある所だけ距離を測る）
function nearWaterOrRoad(x, z) {
  let river = false, road = false;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const i = gridIndex(x + dx * GRID.cell, z + dz * GRID.cell);
    if (i < 0) continue;
    if (GRID.base[i] === KIND.river || GRID.base[i] === KIND.sea) river = true;
    if (GRID.data[i] === KIND.road) road = true;
  }
  if (river && riverDist(x, z) < 4) return true;
  if (road) for (const r of GEO.roads) if (segDist(x, z, r.pts).d < r.w / 2 + 4) return true;
  return false;
}
function chunkTrees(ci, cj) {
  const rnd = rand(ci * 7919 + cj * 104729 + 17);
  const list = { c: [], b: [] };
  const x0 = -SX / 2 + ci * CH, z0 = -SZ / 2 + cj * CH, step = 12;
  for (let z = z0; z < z0 + CH; z += step) for (let x = x0; x < x0 + CH; x += step) {
    const jx = x + rnd() * step, jz = z + rnd() * step;
    // 地表と同じ素材の判定（境目のうねりも同じ）。水・耕地・町には植えない
    const nk = natKindAt(jx, jz);
    if (nk < 0) continue;
    const dens = nk === KIND.forest ? 0.62 + 0.3 * Math.sin(jx * .021 + Math.sin(jz * .013) * 2) : nk === 'pine' ? 0.035 * (1 + Math.sin(jx * .013 + Math.sin(jz * .009) * 3)) : 0;
    const lone = (nk === KIND.wild || nk === KIND.river) && rnd() < 0.0016;
    if (rnd() > dens * 0.85 && !lone) continue;
    if (nearWaterOrRoad(jx, jz)) continue;
    if (noTree.some(([nx, nz, r]) => (jx - nx) ** 2 + (jz - nz) ** 2 < r * r)) continue;
    const kind = nk === 'pine' || rnd() < (heightAt(jx, jz) > 40 ? 0.55 : 0.4) ? 'c' : 'b';
    list[kind].push([jx, jz, 1]);
  }
  for (const [x, z, k, s] of EXTRA_TREES) {
    if (x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH) list[k].push([x, z, s]);
  }
  const g = new THREE.Group();
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  for (const k of ['c', 'b']) {
    if (!list[k].length) continue;
    const mesh = new THREE.InstancedMesh(treeGeo[k], foliage, list[k].length);
    list[k].forEach(([x, z, sc], i) => {
      dummy.position.set(x, heightAt(x, z) - 0.5, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      const s = (0.7 + rnd() * 0.8) * sc;
      dummy.scale.set(s, s * (0.8 + rnd() * 0.5), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (k === 'c') col.setRGB(.22 + rnd() * .06, .32 + rnd() * .08, .2 + rnd() * .04, THREE.SRGBColorSpace);
      else col.setRGB(.34 + rnd() * .12, .45 + rnd() * .12, .22 + rnd() * .06, THREE.SRGBColorSpace);
      mesh.setColorAt(i, col);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}
function updateTrees(target, camH) {
  // 開墾で田に変わった所の木を抜く（開発度の動きが止まってから建て直す）
  if (treesDirty && !devTween) { for (const g of chunks.values()) { scene.remove(g); g.traverse((o) => o.isInstancedMesh && o.dispose()); } chunks.clear(); treesDirty = false; }
  const R = camH > 9000 ? 0 : clamp(1400 + camH * 0.9, 1400, 5200);
  const ci0 = Math.floor((target.x - R + SX / 2) / CH), ci1 = Math.floor((target.x + R + SX / 2) / CH);
  const cj0 = Math.floor((target.z - R + SZ / 2) / CH), cj1 = Math.floor((target.z + R + SZ / 2) / CH);
  let built = 0;
  const want = new Set();
  for (let j = cj0; j <= cj1; j++) for (let i = ci0; i <= ci1; i++) {
    if (i < 0 || j < 0 || i * CH > SX || j * CH > SZ) continue;
    const cx = -SX / 2 + (i + .5) * CH, cz = -SZ / 2 + (j + .5) * CH;
    if (Math.hypot(cx - target.x, cz - target.z) > R + CH * .7) continue;
    const key = i + ',' + j;
    want.add(key);
    if (!chunks.has(key) && built < 2) { const g = chunkTrees(i, j); scene.add(g); chunks.set(key, g); built++; }
  }
  for (const [key, g] of chunks) {
    const [i, j] = key.split(',').map(Number);
    const cx = -SX / 2 + (i + .5) * CH, cz = -SZ / 2 + (j + .5) * CH;
    const far = Math.hypot(cx - target.x, cz - target.z) > R + CH * 2.2;
    if (far) { scene.remove(g); g.traverse((o) => o.isInstancedMesh && o.dispose()); chunks.delete(key); }
    else g.visible = want.has(key);
  }
}

// ───────── 道（地形に沿わせた帯。地表の素材とは別に描く） ─────────
// 地形の三角形と同じ補間で高さを取る（帯が地面に潜らない）
export function meshHeightAt(x, z) {
  const u = clamp((x / SX + 0.5) * (DW - 1), 0, DW - 1.001), v = clamp((z / SZ + 0.5) * (DH - 1), 0, DH - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = DEM[j * DW + i], d = DEM[j * DW + i + 1], b = DEM[(j + 1) * DW + i], c = DEM[(j + 1) * DW + i + 1];
  return fu + fv <= 1 ? a + (d - a) * fu + (b - a) * fv : c + (b - c) * (1 - fu) + (d - c) * (1 - fv);
}
export const roadU = { uPix: { value: 0.001 } };
// 道・野道を地形に沿わせた帯で描く。style：base/rut 色、edge 路肩のぼかし幅、alpha 濃さ
export function buildRoads(list = GEO.roads, style = {}) {
  const pos = [], col = [], idx = [];
  const base = new THREE.Color(style.base || '#b6a37f'), rut = new THREE.Color(style.rut || '#9c8864'); // Color は sRGB の16進から線形へ直して持つ
  const ed = style.edge ?? 2.6, al = style.alpha ?? 1;
  const C = (h) => new THREE.Color(h);
  const verge = C(style.verge || '#9a956a'), edge = C(style.edgeC || '#a8957a'), mid = C(style.mid || '#c4b38f');
  const lat = [], hws = [];
  const emit = (run, hw) => {
    // 横断：踏まれた草の路肩 → 縁 → 轍 → 乾いた路面 → 中央（いちばん白っぽい）
    const OFF = [[-hw - ed, 0, verge], [-hw - ed * .35, .5 * al, verge], [-hw + .4, .95 * al, edge], [-hw * .58, al, rut], [-hw * .25, al, base], [0, al, mid],
      [hw * .25, al, base], [hw * .58, al, rut], [hw - .4, .95 * al, edge], [hw + ed * .35, .5 * al, verge], [hw + ed, 0, verge]];
    const v0 = pos.length / 3;
    run.forEach(([x, z], i) => {
      const [ax, az] = run[Math.max(0, i - 1)], [bx, bz] = run[Math.min(run.length - 1, i + 1)];
      let nx = -(bz - az), nz = bx - ax; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      for (const [o, a, c] of OFF) {
        const px = x + nx * o, pz = z + nz * o;
        pos.push(px, meshHeightAt(px, pz) + 0.12, pz);
        const k = .94 + .12 * Math.sin(x * .07 + z * .05) * Math.sin(z * .11);
        col.push(c.r * k, c.g * k, c.b * k, a);
        lat.push(nx * o, nz * o); hws.push(hw);
      }
    });
    const n = OFF.length;
    for (let i = 0; i < run.length - 1; i++) for (let k = 0; k < n - 1; k++) {
      const a = v0 + i * n + k, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  };
  for (const r of list) {
    let run = [];
    const flush = () => { if (run.length >= 2) emit(run, r.w / 2); run = []; };
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 6));
      for (let s = i === 1 ? 0 : 1; s <= n; s++) {
        const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n;
        // 橋・渡しの区間と地図の外は帯を切る
        if (Math.abs(x) > SX / 2 - 2 || Math.abs(z) > SZ / 2 - 2 || riverDist(x, z) < 2.5) flush(); else run.push([x, z]);
      }
    }
    flush();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('roadLat', new THREE.Float32BufferAttribute(lat, 2));
  g.setAttribute('roadHW', new THREE.Float32BufferAttribute(hws, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.roadGrain = { value: grain };
    shader.uniforms.uPix = roadU.uPix;
    shader.uniforms.uMinPx = { value: style.minPx ?? 4.0 };
    // 引いたとき：画面上で最低 uMinPx 画素の幅を保つよう横へ広げ、少し明るくして見失わないようにする
    shader.vertexShader = 'attribute vec2 roadLat;\nattribute float roadHW;\nuniform float uPix, uMinPx;\nvarying vec2 roadP;\nvarying float roadFar;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float rdist = length((modelViewMatrix * vec4(position, 1.0)).xyz);
        float rsc = max(1.0, uMinPx * rdist * uPix / (2.0 * roadHW));
        transformed.xz += roadLat * (rsc - 1.0);
        transformed.y += (rsc - 1.0) * .04 * roadHW;
        roadFar = rsc;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nroadP = position.xz;');
    shader.fragmentShader = 'varying vec2 roadP;\nvarying float roadFar;\nuniform sampler2D roadGrain;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float nearR = 1.0 - smoothstep(1.2, 2.5, roadFar);
      vec3 gr = texture2D(roadGrain, roadP / 2.3).rgb, gb = texture2D(roadGrain, roadP / 11.0).rgb;
      diffuseColor.rgb *= mix(1.0, .86 + .26 * gr.g + .16 * (gb.r - .5), nearR);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + vec3(.04, .035, .025), 1.0 - nearR);
      diffuseColor.a *= mix(1.0, smoothstep(.0, .35, diffuseColor.a + (gr.b - .5) * .5), nearR);`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.renderOrder = 0;
  scene.add(mesh);
}

// ───────── 橋と渡し ─────────
export const CROSSINGS = []; // {x, z, dir, road, river, len, width, kind:'bridge'|'ferry', y}
export function buildCrossings() {
  const ps = [], boats = [];
  for (const road of GEO.roads) for (const river of GEO.rivers) {
    for (let i = 1; i < road.pts.length; i++) for (let k = 1; k < river.pts.length; k++) {
      const hit = segX(road.pts[i - 1], road.pts[i], river.pts[k - 1], river.pts[k]);
      if (!hit) continue;
      const big = river.hw > 40;
      const len = river.hw * 2 + 14;
      const lvl = river.lvl[k] ?? 1;
      // 中小の川は板橋。幅は街道より狭く、行列はここで細る。
      const width = big ? 0 : river.hw > 20 ? 4.2 : 2.6;
      const c = { x: hit.x, z: hit.z, dir: hit.dir, road: road.id, river: river.id, len, width, kind: big ? 'ferry' : 'bridge', y: lvl + 1.6 };
      CROSSINGS.push(c);
      if (big) {
        for (let b = 0; b < 4; b++) boats.push([hit.x + Math.sin(hit.dir) * (b - 1.5) * river.hw * .45 + (b % 2 ? 6 : -6), hit.z + Math.cos(hit.dir) * (b - 1.5) * river.hw * .45, hit.dir + Math.PI / 2 + (b % 2 ? .2 : -.1)]);
        continue;
      }
      const g = [];
      g.push(part(box(width, 0.35, len), '#6a5238', 0, 0, 0, 0));
      for (const s of [-1, 1]) g.push(part(box(0.18, 0.9, len), '#5a4430', 0, s * (width / 2 - .1), 0.6, 0));
      for (let p = -len / 2 + 3; p < len / 2; p += 5) for (const s of [-1, 1]) g.push(part(box(0.35, 3.2, 0.35), '#4b3a2a', 0, s * (width / 2 - .3), -1.6, p));
      const m = new THREE.Mesh(mergeGeometries(g), MAT);
      m.position.set(hit.x, c.y, hit.z);
      m.rotation.y = hit.dir;
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    }
  }
  if (boats.length) {
    const dummy = new THREE.Object3D();
    const mesh = new THREE.InstancedMesh(SHAPES.boat, MAT, boats.length);
    boats.forEach(([x, z, a], i) => { dummy.position.set(x, heightAt(x, z) + .9, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, new THREE.Color('#e8e2d0')); });
    scene.add(mesh);
  }
}

// ───────── 土地利用の格子 ─────────
export const GRID = (() => {
  const g = GEO.grid, bin = atob(g.data), data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  const ob = atob(g.order), order = new Uint8Array(ob.length);
  for (let i = 0; i < ob.length; i++) order[i] = ob.charCodeAt(i);
  const wb = atob(g.wild), wild = new Uint8Array(wb.length);
  for (let i = 0; i < wb.length; i++) wild[i] = wb.charCodeAt(i);
  return { cell: g.cell, w: g.w, h: g.h, data, base: data.slice(), order, wild, owner: new Uint8Array(g.w * g.h),
    kinds: ['海', '干潟', '川', '葦原', '田', '畑', '原野', '森', '村', '町', '武家地', '寺社', '曲輪', '堀', '道', '土塁・塀'] };
})();
export const KIND = { sea: 0, flat: 1, river: 2, reed: 3, paddy: 4, dry: 5, wild: 6, forest: 7, village: 8, town: 9, buke: 10, temple: 11, castle: 12, moat: 13, road: 14, wall: 15 };
// 通行：0道 1平地 2田・葦原（遅い） 3森 4通れない
export const PASS_OF = [4, 2, 4, 2, 2, 1, 1, 3, 1, 1, 1, 1, 1, 4, 0, 4];
export function gridIndex(x, z) {
  const i = Math.floor((x + SX / 2) / GRID.cell), j = Math.floor((z + SZ / 2) / GRID.cell);
  if (i < 0 || j < 0 || i >= GRID.w || j >= GRID.h) return -1;
  return j * GRID.w + i;
}
export function gridSet(x, z, kind, owner) {
  const k = gridIndex(x, z);
  if (k < 0) return;
  GRID.data[k] = kind;
  if (owner !== undefined) GRID.owner[k] = owner;
}
export function gridFillRect(cx, cz, hx, hz, kind, ang = 0) {
  const c = GRID.cell, ca = Math.cos(ang), sa = Math.sin(ang), R = Math.hypot(hx, hz);
  for (let z = cz - R; z <= cz + R; z += c / 2) for (let x = cx - R; x <= cx + R; x += c / 2) {
    const lx = (x - cx) * ca - (z - cz) * sa, lz = (x - cx) * sa + (z - cz) * ca;
    if (Math.abs(lx) <= hx && Math.abs(lz) <= hz) gridSet(x, z, kind);
  }
}
function rasterRoads() {
  for (const r of GEO.roads) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= L; s += GRID.cell / 3) {
      const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L;
      const k = gridIndex(x, z);
      if (k >= 0 && GRID.data[k] !== KIND.river && GRID.data[k] !== KIND.sea) GRID.data[k] = KIND.road;
    }
  }
}
let gridMesh, gridTex, gridMat;
const LAND_COLORS = ['#2f5a78', '#8c8466', '#3f7fae', '#7b9a58', '#9ccc5e', '#d8c068', '#c9b98a', '#2f6a34', '#b0784a', '#d0503a', '#8e5fb0', '#e0a030', '#f2f0e6', '#3a6aa8', '#f4d6a0', '#5a4a3a'];
const PASS_COLORS = ['#f4e3a2', '#8fcf6a', '#e0a040', '#4f8a50', '#c83c30'];
export function buildGridOverlay() {
  rasterRoads();
  gridTex = new THREE.DataTexture(new Uint8Array(GRID.w * GRID.h * 4), GRID.w, GRID.h);
  gridTex.magFilter = gridTex.minFilter = THREE.NearestFilter;
  gridTex.flipY = false;
  refreshGrid();
  const cols = (arr) => Array.from({ length: 16 }, (_, i) => new THREE.Color(arr[i] || '#000').convertSRGBToLinear());
  gridMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    uniforms: { gridTex: { value: gridTex }, size: { value: new THREE.Vector2(GRID.w, GRID.h) }, cell: { value: GRID.cell },
      origin: { value: new THREE.Vector2(-SX / 2, -SZ / 2) }, mode: { value: 0 }, focus: { value: new THREE.Vector3() }, radius: { value: 2500 },
      land: { value: cols(LAND_COLORS) }, pass: { value: cols(PASS_COLORS) } },
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position,1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform sampler2D gridTex; uniform vec2 size, origin; uniform float cell, radius; uniform int mode; uniform vec3 focus;
      uniform vec3 land[16]; uniform vec3 pass[16]; varying vec3 wp;
      void main(){
        vec2 g = (wp.xz - origin) / cell;
        if (g.x < 0. || g.y < 0. || g.x >= size.x || g.y >= size.y) discard;
        vec4 t = texture2D(gridTex, (floor(g) + .5) / size);
        int k = int(t.r * 255. + .5), p = int(t.g * 255. + .5);
        vec3 c = vec3(0.);
        for (int i = 0; i < 16; i++) { if (mode == 1 && i == k) c = land[i]; if (mode == 2 && i == p) c = pass[i]; }
        vec2 f = fract(g), fw = fwidth(g);
        vec2 e = min(f, 1. - f) / max(fw, vec2(1e-4));
        float line = 1. - smoothstep(.6, 1.6, min(e.x, e.y));
        float fine = 1. - smoothstep(.06, .4, max(fw.x, fw.y));
        float fade = 1. - smoothstep(radius * .55, radius, distance(wp.xz, focus.xz));
        float a = (.30 + .45 * line * fine) * fade;
        gl_FragColor = vec4(mix(c, vec3(.08,.07,.06), line * fine * .55), a);
        #include <colorspace_fragment>
      }`,
  });
  gridMesh = new THREE.Group();
  for (const tile of terrain.children) {
    const overlay = new THREE.Mesh(tile.geometry, gridMat);
    overlay.renderOrder = 4;
    gridMesh.add(overlay);
  }
  gridMesh.renderOrder = 4;
  gridMesh.visible = false;
  scene.add(gridMesh);
}
export function refreshGrid() {
  const d = gridTex.image.data;
  for (let i = 0; i < GRID.w * GRID.h; i++) { d[i * 4] = GRID.data[i]; d[i * 4 + 1] = PASS_OF[GRID.data[i]]; d[i * 4 + 2] = GRID.owner[i]; d[i * 4 + 3] = 255; }
  gridTex.needsUpdate = true;
  refreshGround();
}
// 地表に描く素材。道は帯で描くので下の地面の素材、未開墾の耕地は開発度と順番でシェーダが原野にする。
// 城の曲輪・堀・土塁のマスは草地（城の地面・堀・土塁は城の側で描く）。
export function shownKind(i) {
  const k = GRID.data[i], b = GRID.base[i];
  // 葦原・原も開墾の順番を持つ（終盤に田になる）。地表では耕地として扱い、未開墾の姿はシェーダが描く
  if ((b === KIND.reed || b === KIND.wild) && (k === b || k === KIND.paddy || k === KIND.dry || k === KIND.road)) return b === KIND.wild && GRID.wild[i] === 2 ? KIND.dry : KIND.paddy;
  if (k === KIND.road) return b;
  if (k === KIND.wild && (b === KIND.paddy || b === KIND.dry)) return b;
  if (k === KIND.castle || k === KIND.moat || k === KIND.wall) return KIND.wild;
  return k;
}
export function refreshGround() {
  if (!splatTex) return;
  const d = splatTex.image.data;
  for (let i = 0; i < GRID.w * GRID.h; i++) {
    const k = shownKind(i);
    d[i * 4] = k;
    d[i * 4 + 1] = k === KIND.paddy || k === KIND.dry ? GRID.order[i] : 255;
    d[i * 4 + 2] = GRID.wild[i]; d[i * 4 + 3] = 255;
  }
  splatTex.needsUpdate = true;
}
// 開発度を変える。格子の田・畑／原野も同じ順番で切り替える。animate なら数秒かけて境目を動かす
// 開発度が変わったときに呼ぶ（村の家・開墾の人足など）
export const devHooks = [];
export function setDevelopment(v, animate) {
  if (animate) devTween = { from: devU.value, to: v, t0: performance.now(), dur: 3200 };
  else { devTween = null; devU.value = v; }
  const lim = Math.round(v * 255);
  for (let i = 0; i < GRID.data.length; i++) {
    const b = GRID.base[i], k = GRID.data[i];
    if ((b === KIND.paddy || b === KIND.dry) && (k === KIND.paddy || k === KIND.dry || k === KIND.wild)) GRID.data[i] = GRID.order[i] < lim ? b : KIND.wild;
    else if ((b === KIND.reed || b === KIND.wild) && GRID.order[i] < 255 && (k === b || k === KIND.paddy || k === KIND.dry)) GRID.data[i] = GRID.order[i] < lim ? (b === KIND.wild && GRID.wild[i] === 2 ? KIND.dry : KIND.paddy) : b;
  }
  if (gridTex) refreshGrid();
  treesDirty = true;
  for (const f of devHooks) f(v);
}
export function setGridMode(mode) { // 0なし 1土地利用 2通行
  if (!gridMesh) return;
  gridMat.uniforms.mode.value = mode;
  gridMesh.visible = mode > 0;
}
export const GRID_LEGEND = { land: LAND_COLORS, pass: PASS_COLORS, passNames: ['道', '平地', '田・葦原（遅い）', '森', '通れない'] };

// ───────── 名札 ─────────
const labels = [];
let labelRoot;
export function setLabelRoot(el) { labelRoot = el; }
export function addLabel(text, cls, x, y, z, opt = {}) {
  const el = document.createElement('div');
  el.className = 'tag ' + cls;
  el.innerHTML = text;
  if (opt.onClick) { el.addEventListener('click', opt.onClick); el.classList.add('click'); }
  labelRoot.appendChild(el);
  const L = { el, p: new THREE.Vector3(x, y, z), min: opt.min ?? 0, max: opt.max ?? 1e9, group: opt.group || 'map', visible: true };
  labels.push(L);
  return L;
}
export function removeLabel(L) { L.el.remove(); labels.splice(labels.indexOf(L), 1); }
const groupOn = { map: true, unit: true };
let labelScale = 1;
export function setLabelScale(v) { labelScale = v; }
export function showLabelGroup(g, on) { groupOn[g] = on; }
const v3 = new THREE.Vector3();
function updateLabels(w, h) {
  for (const L of labels) {
    v3.copy(L.p).project(camera);
    const d = camera.position.distanceTo(L.p);
    const on = groupOn[L.group] && L.visible && v3.z < 1 && d >= L.min && d <= L.max && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
    L.el.style.display = on ? '' : 'none';
    if (on) L.el.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v3.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)${labelScale !== 1 ? ` scale(${labelScale})` : ''}`;
  }
}

// ───────── カメラ ─────────
let fly = null;
export function view(x, z, dist, pitch = 0.95, yaw = 0.35) {
  return { x, z, dist, pitch, yaw };
}
function camFrom(v) {
  const t = new THREE.Vector3(v.x, heightAt(v.x, v.z), v.z);
  const p = new THREE.Vector3(
    t.x + Math.sin(v.yaw) * Math.cos(v.pitch) * v.dist,
    t.y + Math.sin(v.pitch) * v.dist,
    t.z + Math.cos(v.yaw) * Math.cos(v.pitch) * v.dist);
  return { t, p };
}
export function jumpTo(v) {
  // 直前のドラッグの慣性を使い切ってから、新しい視点を置く。
  if (controls.enableDamping) {
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
  }
  const { t, p } = camFrom(v);
  controls.target.copy(t); camera.position.copy(p); controls.update();
}
export function flyTo(v, dur = 2) {
  const { t, p } = camFrom(v);
  fly = { t0: performance.now(), dur: dur * 1000, ft: controls.target.clone(), fp: camera.position.clone(), tt: t, tp: p,
    lift: Math.max(0, Math.min(camera.position.distanceTo(p) * 0.25, 6000)) };
}
export function cancelFly() { fly = null; }
let follow = null;
export function setFollow(fn) { follow = fn; }

// ───────── 毎フレーム ─────────
const frameFns = [];
export function onFrame(fn) { frameFns.push(fn); }
const clock = new THREE.Clock();
export let running = false;
export function start(labelW, labelH) {
  if (running) return;
  running = true;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
    windU.value = t;
    if (devTween) { const k = clamp((performance.now() - devTween.t0) / devTween.dur, 0, 1), e = k * k * (3 - 2 * k); devU.value = devTween.from + (devTween.to - devTween.from) * e; if (k >= 1) devTween = null; }
    if (fly) {
      const k = clamp((performance.now() - fly.t0) / fly.dur, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      controls.target.lerpVectors(fly.ft, fly.tt, e);
      camera.position.lerpVectors(fly.fp, fly.tp, e);
      camera.position.y += Math.sin(k * Math.PI) * fly.lift;
      if (k >= 1) fly = null;
    } else if (follow) {
      const p = follow();
      if (p) { const d = new THREE.Vector3(p.x, p.y, p.z).sub(controls.target); controls.target.add(d.multiplyScalar(0.06)); camera.position.add(d); }
    }
    controls.update();
    camera.near = clamp(camera.position.distanceTo(controls.target) * 0.004, 1.5, 60); camera.updateProjectionMatrix();
    const tg = controls.target, camH = camera.position.y - heightAt(camera.position.x, camera.position.z);
    const dist = camera.position.distanceTo(tg);
    placeSun(tg, dist);
    roadU.uPix.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, renderer.domElement.clientHeight);
    scene.fog.density = clamp(0.00012 - dist * 0.0000000045, 0.000028, 0.00012);
    if (gridMat) { gridMat.uniforms.focus.value.copy(tg); gridMat.uniforms.radius.value = clamp(dist * 1.6, 600, 12000); }
    updateTrees(tg, camH);
    for (const f of frameFns) f(dt, t, dist);
    renderer.render(scene, camera);
    const el = renderer.domElement;
    updateLabels(el.clientWidth, el.clientHeight);
  });
}
export function stop() { running = false; renderer.setAnimationLoop(null); }
