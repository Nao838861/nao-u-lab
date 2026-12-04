// 尾張一国の3D地図：地形・地表・森・村・橋・土地利用の格子表示・カメラ・名札。
// 城と城下は castles.js、兵は army.js が受け持つ。
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { applyGroundDetail } from './ground.js';
import { part, box, gable, hip, MAT, SHAPES, rand, clamp, smooth, mergeGeometries, tintMaterial, windU } from './shapes.js';

export const META = window.OW_META, GEO = window.OW_GEO;
export const { SX, SZ, DW, DH } = META;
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
const ready = { trees: null };
export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SX, SZ, DW - 1, DH - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, DEM[i]);
  geo.computeVertexNormals();
  terrainGeo = geo;
  const tex = loader.load(window.OW_GROUND);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  grain.anisotropy = tex.anisotropy;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  const cover = loader.load(window.OW_MASK, (t) => { ready.trees = t.image; });
  const levee = loader.load(window.OW_LEVEE);
  levee.anisotropy = tex.anisotropy;
  const water = loader.load(window.OW_WATER);
  water.anisotropy = tex.anisotropy;
  applyGroundDetail(mat, cover, grain, SX, SZ, levee, water, META.TW, META.TH, devU);
  terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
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
let maskPx = null, maskW = 0, maskH = 0;
function chunkTrees(ci, cj) {
  const rnd = rand(ci * 7919 + cj * 104729 + 17);
  const list = { c: [], b: [] };
  const x0 = -SX / 2 + ci * CH, z0 = -SZ / 2 + cj * CH, step = 12;
  for (let z = z0; z < z0 + CH; z += step) for (let x = x0; x < x0 + CH; x += step) {
    const jx = x + rnd() * step, jz = z + rnd() * step;
    const u = Math.floor((jx / SX + .5) * maskW), v = Math.floor((jz / SZ + .5) * maskH);
    if (u < 0 || v < 0 || u >= maskW || v >= maskH) continue;
    const o = (v * maskW + u) * 4, R = maskPx[o], G = maskPx[o + 1];
    if (R < 20 || R > 48) continue; // 水と田畑には植えない
    const dens = G / 255;
    const lone = rnd() < 0.0016;
    if (rnd() > dens * 0.85 && !lone) continue;
    if (noTree.some(([nx, nz, r]) => (jx - nx) ** 2 + (jz - nz) ** 2 < r * r)) continue;
    const kind = rnd() < (heightAt(jx, jz) > 40 ? 0.55 : 0.4) ? 'c' : 'b';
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
  if (!maskPx) {
    if (!ready.trees) return;
    const img = ready.trees, cv = document.createElement('canvas');
    cv.width = maskW = img.width; cv.height = maskH = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    maskPx = ctx.getImageData(0, 0, maskW, maskH).data;
  }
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

// ───────── 村 ─────────
export function buildVillages(skip) {
  const lots = { noka: [], barn: [] };
  for (const v of GEO.villages) {
    if (skip(v.x, v.z)) continue;
    const r = rand(v.seed);
    for (let i = 0; i < v.n; i++) {
      const a = r() * 6.28, d = 6 + r() * v.r * 0.8, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
      if (riverDist(x, z) < 12) continue;
      lots.noka.push([x, z, r() * 3.14]);
      if (r() < .5) lots.barn.push([x + 9 * Math.cos(a + 1), z + 9 * Math.sin(a + 1), r() * 3.14]);
    }
    // 屋敷林と村の鎮守の森
    for (let i = 0; i < 16; i++) {
      const a = r() * 6.28, d = v.r * (0.7 + r() * .5);
      EXTRA_TREES.push([v.x + Math.cos(a) * d, v.z + Math.sin(a) * d, r() < .45 ? 'c' : 'b', 0.9 + r() * .3]);
    }
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const pal = { noka: ['#8a7350', '#7a6648', '#94805a', '#6f5e44'], barn: ['#8a7350', '#7a6648'] };
  for (const [k, list] of Object.entries(lots)) {
    const mesh = new THREE.InstancedMesh(SHAPES[k], MAT, list.length);
    const r = rand(k.length * 31);
    list.forEach(([x, z, a], i) => {
      dummy.position.set(x, heightAt(x, z) - .2, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(.9 + r() * .25); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(pal[k][Math.floor(r() * pal[k].length)]));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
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
  return { cell: g.cell, w: g.w, h: g.h, data, base: data.slice(), order, owner: new Uint8Array(g.w * g.h),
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
  gridMesh = new THREE.Mesh(terrainGeo, gridMat);
  gridMesh.renderOrder = 4;
  gridMesh.visible = false;
  scene.add(gridMesh);
}
export function refreshGrid() {
  const d = gridTex.image.data;
  for (let i = 0; i < GRID.w * GRID.h; i++) { d[i * 4] = GRID.data[i]; d[i * 4 + 1] = PASS_OF[GRID.data[i]]; d[i * 4 + 2] = GRID.owner[i]; d[i * 4 + 3] = 255; }
  gridTex.needsUpdate = true;
}
// 開発度を変える。格子の田・畑／原野も同じ順番で切り替える。animate なら数秒かけて境目を動かす
export function setDevelopment(v, animate) {
  if (animate) devTween = { from: devU.value, to: v, t0: performance.now(), dur: 3200 };
  else { devTween = null; devU.value = v; }
  const lim = Math.round(v * 255);
  for (let i = 0; i < GRID.data.length; i++) {
    const b = GRID.base[i], k = GRID.data[i];
    if ((b === KIND.paddy || b === KIND.dry) && (k === KIND.paddy || k === KIND.dry || k === KIND.wild)) GRID.data[i] = GRID.order[i] < lim ? b : KIND.wild;
  }
  if (gridTex) refreshGrid();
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
export function jumpTo(v) { const { t, p } = camFrom(v); controls.target.copy(t); camera.position.copy(p); controls.update(); }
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
