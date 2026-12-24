// 関ヶ原 1600 — 描画と再生（部隊シミュは sim.js、史実シナリオは scenario.js）
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cohorts } from './cohorts.js';
import { UNITS, SIDE } from './units.js';
import { createSim, stepSim, prepare, hhmm, koku, sideTotals, isBroken, T_START, T_END, SIM_DT } from './sim.js';
import { createMarch, stepMarch, marchPosition } from './march.js';
import { ReplayPoints } from './checkpoints.js';
import { Footsteps } from './footsteps.js';
import { cardMaps, runCardAnim } from './maps.js';
import { officerProfile, loadOfficerPortrait } from './officers.js';
import { initZukan } from './zukan.js';
import { ZK_PEOPLE } from './episodes.js';
import { LINES, SUPPORTING_SPEAKERS } from './lines.js';
import { applyGroundDetail, nearbyStubble } from './terrain.js';
import { PARAMS, makeBrain, retarget, EVENTS, DEFAULT_OPTS, OPTIONS, ROUT_EVENTS, routText, scenarioUnits } from './scenario.js';

// ───────────────── 地形データ ─────────────────
const M = window.DEM_META;
const DW = M.width, DH = M.height, SX = M.meters_x, SY = M.meters_y;
const DEM = (() => {
  const bin = atob(window.DEM_B64);
  const u16 = new Uint16Array(DW * DH);
  for (let i = 0; i < u16.length; i++) u16[i] = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
  const f = new Float32Array(u16.length);
  for (let i = 0; i < f.length; i++) f[i] = u16[i] / 10;
  return f;
})();
const CLON = (M.west + M.east) / 2, CLAT = (M.north + M.south) / 2;
export function ll2xz(lon, lat) {
  return [(lon - CLON) / (M.east - M.west) * SX, (CLAT - lat) / (M.north - M.south) * SY];
}
export function heightAt(x, z) {
  const u = Math.min(Math.max((x / SX + 0.5) * (DW - 1), 0), DW - 1.001);
  const v = Math.min(Math.max((z / SY + 0.5) * (DH - 1), 0), DH - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = DEM[j * DW + i], b = DEM[j * DW + i + 1], c = DEM[(j + 1) * DW + i], d = DEM[(j + 1) * DW + i + 1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}

// ───────────────── レンダラ ─────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc8ccc6, 0.00016);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 2, 60000);
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 8;
controls.maxDistance = 16000;
controls.screenSpacePanning = false;
controls.zoomToCursor = true;

// 空（朝の薄曇り）
{
  const g = new THREE.SphereGeometry(30000, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x8fa6bd) }, hor: { value: new THREE.Color(0xdad8cf) } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, hor; varying vec3 p; void main(){ float h = clamp(normalize(p).y*2.2,0.,1.); gl_FragColor = vec4(mix(hor, top, h),1.); }',
  });
  const sky = new THREE.Mesh(g, m);
  sky.renderOrder = -1;
  scene.add(sky);
  scene.userData.sky = sky;
}
// 光：朝8時頃、東南東の低い太陽
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.position.set(6000, 3800, 2600);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xc4d0dc, 0x5a5040, 1.15));

// ───────────────── 地形 ─────────────────
let updateStubble, terrain;
{
  const geo = new THREE.PlaneGeometry(SX, SY, DW - 1, DH - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, DEM[i]);
  geo.computeVertexNormals();
  const loader = new THREE.TextureLoader();
  const grain = loader.load(window.GROUND_DETAIL);
  const tex = loader.load(window.GROUND_JPG, () => { buildTrees(tex.image, grain); });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  // 刈株は材質マスクと畦の距離場の両方が読めてから立てる（畦の上には立てない）
  let pending = 2;
  const stubbleReady = () => { if (--pending === 0) updateStubble = nearbyStubble(THREE, scene, cover.image, SX, SY, heightAt, levee.image); };
  const cover = loader.load(window.GROUND_MASK, stubbleReady);
  const levee = loader.load(window.GROUND_LEVEE, stubbleReady);
  levee.anisotropy = tex.anisotropy;
  const water = loader.load(window.GROUND_WATER);
  water.anisotropy = tex.anisotropy;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.anisotropy = tex.anisotropy;
  applyGroundDetail(mat, cover, grain, SX, SY, levee, water);
  terrain = new THREE.Mesh(geo, mat);
  scene.add(terrain);
  // 外周の地面（地図の外を霧に溶かす）
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(80000, 80000), new THREE.MeshLambertMaterial({ color: 0x6f6a4c }));
  outer.rotateX(-Math.PI / 2); outer.position.y = 5;
  scene.add(outer);
}

// ───────────────── 形状ユーティリティ ─────────────────
const C = (h) => new THREE.Color(h);
function part(g, color, armor, x, y, z, rx = 0, ry = 0, rz = 0) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), am = new Float32Array(n);
  const c = C(color).convertSRGBToLinear();
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; am[i] = armor; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('armor', new THREE.BufferAttribute(am, 1));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const SKIN = '#c49a76', CLOTH = '#2e2822', WOOD = '#5a4128', IRON = '#9a9a9a', WHITE = '#ffffff';

// 脚の下端だけを交互に運ぶ。旗・胴・馬印には歩幅を加えない。
function leg(g, side) {
  const pos = g.attributes.position, stride = new Float32Array(pos.count);
  g.computeBoundingBox();
  const top = g.boundingBox.max.y, height = top - g.boundingBox.min.y;
  for (let i = 0; i < pos.count; i++) stride[i] = side * (top - pos.getY(i)) / height;
  g.setAttribute('stride', new THREE.BufferAttribute(stride, 1));
  return g;
}
function marchingBody(parts) {
  for (const g of parts) if (!g.hasAttribute('stride')) {
    g.setAttribute('stride', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  }
  return mergeGeometries(parts);
}

// 足軽（正面 = +Z）
function footman(weapon) {
  const ps = [
    leg(part(box(0.15, 0.74, 0.24), CLOTH, 0, -0.10, 0.37, 0), -1),
    leg(part(box(0.15, 0.74, 0.24), CLOTH, 0, 0.10, 0.37, 0), 1),
    part(box(0.52, 0.22, 0.36), WHITE, 1, 0, 0.80, 0),            // 草摺
    part(box(0.46, 0.50, 0.30), WHITE, 1, 0, 1.15, 0),            // 胴
    part(box(0.14, 0.42, 0.14), WHITE, 1, 0.30, 1.12, 0.04),      // 腕
    part(box(0.14, 0.42, 0.14), WHITE, 1, -0.30, 1.12, 0.04),
    part(box(0.20, 0.22, 0.22), SKIN, 0, 0, 1.50, 0),             // 顔
    part(new THREE.ConeGeometry(0.31, 0.15, 6), WHITE, 1, 0, 1.66, 0), // 陣笠
    part(box(0.025, 1.0, 0.025), WOOD, 0, 0, 1.85, -0.17),        // 指物竿
  ];
  if (weapon === 'yari') {
    ps.push(part(box(0.035, 4.8, 0.035), WOOD, 0, 0.34, 2.2, 0.05));
    ps.push(part(new THREE.ConeGeometry(0.04, 0.32, 4), IRON, 0, 0.34, 4.75, 0.05));
  } else if (weapon === 'teppo') {
    ps.push(part(box(0.05, 1.35, 0.05), '#3a2a1a', 0, 0.30, 1.30, 0.10, 0, 0, -0.25));
  } else if (weapon === 'yumi') {
    ps.push(part(box(0.03, 2.1, 0.05), '#4a2e18', 0, 0.33, 1.25, 0.05, 0, 0, 0.12));
  } else if (weapon === 'nimotsu') {
    ps.push(part(box(0.5, 0.4, 0.4), '#7a6a4a', 0, 0, 1.25, -0.3)); // 背負い荷
  }
  return marchingBody(ps);
}
function footFlag() {
  const g = new THREE.PlaneGeometry(0.34, 0.6, 2, 1);
  g.translate(0.17, 2.08, -0.19);
  return flagify(g, 0);
}
function horseman(separateRider = false) {
  const H = '#4a3526';
  const ps = [
    part(box(0.52, 0.62, 1.75), H, 0, 0, 1.30, 0),
    part(box(0.30, 0.78, 0.36), H, 0, 0, 1.78, 0.88, -0.55),
    part(box(0.24, 0.26, 0.56), H, 0, 0, 2.05, 1.22, 0.25),
    leg(part(box(0.12, 1.0, 0.12), H, 0, 0.17, 0.5, 0.65), 1), leg(part(box(0.12, 1.0, 0.12), H, 0, -0.17, 0.5, 0.65), -1),
    leg(part(box(0.12, 1.0, 0.12), H, 0, 0.17, 0.5, -0.65), -1), leg(part(box(0.12, 1.0, 0.12), H, 0, -0.17, 0.5, -0.65), 1),
    part(box(0.09, 0.7, 0.10), '#2a1d14', 0, 0, 1.25, -0.98, 0.35),
    part(box(0.62, 0.28, 0.40), CLOTH, 0, 0, 1.70, 0.05),
    part(box(0.48, 0.56, 0.32), WHITE, 1, 0, 2.05, 0.05),
    part(box(0.20, 0.22, 0.22), SKIN, 0, 0, 2.44, 0.05),
    part(box(0.30, 0.16, 0.30), WHITE, 1, 0, 2.60, 0.05),
    part(box(0.025, 1.3, 0.025), WOOD, 0, 0, 2.95, -0.16),
    part(box(0.035, 3.6, 0.035), WOOD, 0, 0.34, 2.6, 0.2),
  ];
  if (separateRider) {
    const rider = ps.slice(8);
    for (const side of [-1,1]) {
      rider.push(part(box(0.18,0.39,0.29),WHITE,1,side*0.3,2.04,0.05,-0.3),
        part(box(0.15,0.36,0.16),CLOTH,0,side*0.28,1.86,0.22,-0.95),
        part(box(0.17,0.52,0.22),CLOTH,0,side*0.33,1.52,0.06,0.2),
        part(box(0.18,0.13,0.30),WOOD,0,side*0.34,1.28,0.14));
    }
    rider.push(part(new THREE.ConeGeometry(0.27,0.24,8),WHITE,1,0,2.69,0.05),
      part(box(0.2,0.035,0.04),'#d6b37c',0,0,2.51,0.21));
    // 寄りで見える胸・臀・鼻先は面取りした馬体にする。通常の騎馬の頂点数は増やさない。
    const oval = (w,h,d,color,x,y,z,tilt=0) => part(new THREE.SphereGeometry(1,10,7).scale(w,h,d),color,0,x,y,z,tilt);
    const horse = [...ps.slice(3,8), oval(0.40,0.43,0.94,'#79513b',0,1.22,0),
      oval(0.32,0.52,0.36,'#82543b',0,1.62,0.64,0.45),
      oval(0.20,0.29,0.40,'#79513b',0,1.98,0.98,0.34),
      oval(0.16,0.17,0.26,'#503e34',0,1.86,1.24),
      part(box(0.70,0.12,0.77),'#884531',0,0,1.60,-0.05)];
    for (const side of [-1,1]) {
      horse.push(part(new THREE.ConeGeometry(0.074,0.27,5),'#63432f',0,side*0.12,2.25,0.85),
        part(box(0.035,0.04,0.92),'#c59a68',0,side*0.21,1.87,0.56,0.22));
    }
    const shapes = { horse: marchingBody(horse), rider: marchingBody(rider) };
    // 素材の頂点色は通常の兵用に暗め。近景では元の革・肌の色に戻す。
    for (const geo of Object.values(shapes)) {
      const colors = geo.attributes.color, color = new THREE.Color();
      for (let i=0;i<colors.count;i++) {
        color.fromBufferAttribute(colors,i).convertLinearToSRGB();
        colors.setXYZ(i,color.r,color.g,color.b);
      }
    }
    return shapes;
  }
  return marchingBody(ps);
}
function horseFlag() {
  const g = new THREE.PlaneGeometry(0.38, 0.7, 2, 1);
  g.translate(0.19, 3.22, -0.18);
  return flagify(g, 0);
}
function noboriPole() {
  return marchingBody([part(box(0.07, 6.0, 0.07), '#3b2a1a', 0, 0, 3.0, 0), part(box(0.75, 0.05, 0.05), '#3b2a1a', 0, 0.38, 5.95, 0)]);
}
function noboriFlag() {
  const g = new THREE.PlaneGeometry(0.72, 3.4, 3, 6);
  g.translate(0.40, 4.2, 0);
  return flagify(g, 0);
}
// 旗のなびき用: 竿からの距離 flex
function flagify(g) {
  g = g.toNonIndexed();
  const p = g.attributes.position, fx = new Float32Array(p.count);
  let minX = Infinity; for (let i = 0; i < p.count; i++) minX = Math.min(minX, p.getX(i));
  for (let i = 0; i < p.count; i++) fx[i] = p.getX(i) - minX;
  g.setAttribute('flex', new THREE.BufferAttribute(fx, 1));
  return g;
}

// 胴・笠だけを部隊の具足色に染めるマテリアル
function bodyMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float armor;')
      .replace('#include <color_vertex>', `
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, armor);
        #endif`);
  };
  return m;
}
const windU = { value: 0 };
function flagMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = windU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float flex;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        transformed.z += sin(uTime * 3.2 + ph + flex * 5.0 + position.y * 1.3) * 0.18 * flex;`);
  };
  return m;
}

const GEO = {
  yari: footman('yari'), teppo: footman('teppo'), yumi: footman('yumi'), nimotsu: footman('nimotsu'),
  kiba: horseman(), footFlag: footFlag(), horseFlag: horseFlag(), nobPole: noboriPole(), nobFlag: noboriFlag(),
};
const MAT = { body: bodyMaterial(), flag: flagMaterial() };


// ───────────────── 動く部隊のシェーダ ─────────────────
// 左右の列の前・中・後の足元と歩速を受け取り、各兵と指物を同じ持ち場に置く。
// 地面の高さは DEM テクスチャから頂点シェーダで引く。
const demTex = new THREE.DataTexture(DEM, DW, DH, THREE.RedFormat, THREE.FloatType);
demTex.needsUpdate = true;
const CROWD_SAMPLES=13, CROWD_INTERVAL=0.45;
const SHARED = {
  footMap: { value: null }, cohortMap: { value: null }, cohortAlpha: { value: 1 },
  crowdMap: { value: null }, crowdHead: { value: 0 }, crowdPhase: { value: 0 }, crowdTime: { value: 0 },
  shotSubject: { value: new THREE.Vector3() },
  uDem: { value: demTex }, uDemInfo: { value: new THREE.Vector4(DW, DH, SX, SY) }, uTime: { value: 0 }, uAnim: { value: 0 },
};
const UNIT_PARS = `
uniform vec3 shotSubject; // xz座標と手前の兵を透かす幅（通常は0）
uniform vec4 uMarch[6]; uniform vec2 uExtent; uniform vec3 uLook;
uniform float uVis; uniform vec3 uRout; varying float vExit;
uniform float uTime; uniform float uAnim; uniform sampler2D uDem; uniform vec4 uDemInfo;
attribute float aRank; attribute float aCohort; attribute float aFoot; uniform sampler2D footMap; uniform sampler2D cohortMap; uniform float cohortAlpha;
float demH(vec2 p) {
  vec2 g = clamp((p / uDemInfo.zw + 0.5) * (uDemInfo.xy - 1.0), vec2(0.0), uDemInfo.xy - 1.001);
  ivec2 i = ivec2(floor(g)); vec2 f = fract(g);
  float a = texelFetch(uDem, i, 0).r, b = texelFetch(uDem, i + ivec2(1, 0), 0).r;
  float c = texelFetch(uDem, i + ivec2(0, 1), 0).r, d = texelFetch(uDem, i + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec2 rotY(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x + s * v.y, -s * v.x + c * v.y); }
float wrapA(float a) { return mod(a + PI, 2.0 * PI) - PI; }
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float soldierSeed() { return fract(aRank*271.79+fract(aCohort*0.7548777)*17.1); }
uniform sampler2D crowdMap;
uniform int crowdHead;
uniform float crowdPhase, crowdTime;
vec4 crowdSample(int id, int age) {
  int layer=(crowdHead+${CROWD_SAMPLES}-age)%${CROWD_SAMPLES};
  return texelFetch(crowdMap,ivec2(id%64,(id/64)*${CROWD_SAMPLES}+layer),0);
}
// xyは組の足取り、zは列の向き、wは移動・交戦による列の乱れ。各兵が違う時点を辿る。
vec4 delayedPose(int id, float seconds) {
  // 最も早い兵も、歩いて到達した二点の間を動く。
  float age=1.0+seconds/${CROWD_INTERVAL}-crowdPhase;
  int i=int(floor(age));
  vec4 recent=crowdSample(id,i), older=crowdSample(id,i+1);
  float t=fract(age);
  return vec4(mix(recent.xy,older.xy,t),recent.z+wrapA(older.z-recent.z)*t,mix(recent.w,older.w,t));
}
// xy は地上の位置、zw はその場所の歩行速度。遠景の色面も同じ六点に張る。
vec4 marchAt(vec2 slot) {
  float col = (slot.x / uExtent.x + 1.0) * 0.5, row = slot.y / uExtent.y + 1.0;
  int band = row < 1.0 ? 0 : 1, i = 2 * band;
  return mix(mix(uMarch[i], uMarch[i+1], col), mix(uMarch[i+2], uMarch[i+3], col), row - float(band));
}
#ifdef USE_INSTANCING
// 兵一人の足元（ワールド xz）と体の向き。yaw は rotY の角度（前 = (sin, cos)）。act は動きの大きさ（上下動用）
void unitPose(out vec2 foot, out float yaw, out float act) {
  vec2 slot = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
  vExit = 1.0;
  if (aCohort < 0.0) {
    vec4 track=marchAt(slot); foot=track.xy + uRout.xy*uRout.z; yaw=uLook.y; act=0.0;
    vExit=1.0-smoothstep(5.5,7.0,uRout.z); return;
  }
  int id=int(aCohort), col=(id%64)*3, row=id/64;
  vec4 path=texelFetch(cohortMap,ivec2(col,row),0);
  vec4 pose=texelFetch(cohortMap,ivec2(col+1,row),0);
  vec4 state=texelFetch(cohortMap,ivec2(col+2,row),0);
  if (aRank>pose.w) { foot=path.zw; yaw=pose.z; act=-1.0; return; }
  // 組と兵の番号で決める。描画人数が変わっても同じ兵と指物は同じ一歩を踏む。
  float seed=soldierSeed();
  float side=hash1(seed*57.7), phase=6.2831853*side;
  vec2 local=slot+vec2(seed-0.5,side-0.5)*(1.0-state.y)*1.8;
  vec4 personal=vec4(0.0);
  if (aFoot>=0.0) {
    int person=int(aFoot);
    personal=texelFetch(footMap,ivec2(person%256,person/256),0);
  }
  // 待機が続いた組は履歴を読まない。個別の足取りを持つ兵は最後の一歩まで描く。
  if (state.x<0.0) {
    yaw=pose.y+wrapA(pose.z-pose.y)*cohortAlpha;
    foot=path.zw+rotY(local,state.z); act=0.0;
    if (aFoot>=0.0) {
      vec2 walk=personal.zw-personal.xy;
      foot=mix(personal.xy,personal.zw,cohortAlpha);
      act=clamp(length(walk)/2.4,0.0,1.0);
      if (length(walk)>0.3) yaw=atan(walk.x,walk.y);
    }
    return;
  }
  // 数人ずつ先に出る場所と後に続く場所を作り、同じ場所でも全員は同時に出さない。
  float pocket=0.5+0.5*sin(slot.x*0.46+slot.y*0.21+aCohort*4.7);
  float reaction=smoothstep(0.12,0.87,0.59*seed+0.31*pocket+0.10*clamp(0.5-slot.y*0.1,0.0,1.0));
  float spread=state.x;
  float delay=spread*reaction*(4.15+0.55*sin(crowdTime*0.45+phase));
  float alpha=cohortAlpha;
  vec2 center=mix(path.xy,path.zw,alpha);
  float rankYaw=pose.x+wrapA(state.z-pose.x)*alpha;
  if (state.w>0.0) { center=path.xy; rankYaw=pose.x; }
  vec4 past=delayedPose(id,delay);
  // 早送りでも列の中に長い空白を作らない。共通の足取りから兵一人が遅れる距離だけを抑える。
  if (spread<0.99) {
    vec4 formation=delayedPose(id,0.0);
    vec2 gap=past.xy-formation.xy;
    float limit=mix(4.0,19.0,reaction)*spread/(1.0-spread);
    past.xy=formation.xy+gap*min(1.0,limit/max(0.001,length(gap)));
    past.z=formation.z+wrapA(past.z-formation.z)*spread;
  }
  vec2 behind=past.xy-center;
  // 横を回り込む兵と一歩ずつ押し引きする兵。数秒かけて収束し、静止時にはずれを残さない。
  float push=sin(crowdTime*(0.30+0.18*seed)+phase+3.1*pocket);
  vec2 detour=vec2((side-0.5)*8.0+2.2*sin(crowdTime*0.36+phase),
                   (pocket-0.5)*7.0+push*4.2)*past.w*spread;
  vec2 offset=behind+rotY(detour,past.z);
  if (state.w > 0.0) {
    // 潰走を始めた足元から、再生倍率に依存しない走幅で逃がす。旗も持ち主と同じ軌跡を取る。
    float age=max(0.0,uAnim-(state.w-1.0));
    float heading=pose.z+(seed-0.5)*0.38;
    float runAge=max(0.0,age-reaction*2.8);
    vec2 start=aFoot>=0.0?personal.zw:path.xy+rotY(local,pose.x);
    start+=behind+rotY(detour,past.z)*(1.0-smoothstep(1.0,4.5,age));
    foot=start+vec2(sin(heading),cos(heading))*runAge*(aFoot>=0.0?1.30:mix(4.2,5.4,seed));
    yaw=pose.y+wrapA(heading-pose.y)*smoothstep(0.0,0.4,age);
    act=1.4*smoothstep(0.0,0.18,runAge);
    float leave=3.0+3.5*hash1(aCohort*3.7+aRank*79.0);
    vExit=1.0-smoothstep(leave,leave+1.4,age);
  } else if (aFoot>=0.0) {
    foot=mix(personal.xy,personal.zw,alpha)+offset;
    vec2 walk=personal.zw-personal.xy;
    yaw=pose.y+wrapA(pose.z-pose.y)*alpha;
    act=clamp(length(walk)/2.4,0.0,1.0);
    if (length(walk)>0.3 && state.x<0.5) yaw=atan(walk.x,walk.y);
  } else {
    foot=center+rotY(local,past.z)+offset;
    yaw=pose.y+wrapA(pose.z-pose.y)*alpha;
    act=past.w;
  }
  if (state.w<=0.0) {
    yaw+=wrapA(past.z-rankYaw)+(side-0.5)*0.75*past.w*spread;
    act=min(1.0,max(act,past.w)*(0.58+0.42*sin(crowdTime*1.65+phase)));
  }
}
#endif
`;
const UNIT_NORMAL = `
vec2 uFoot; float uBodyYaw, uAct;
unitPose(uFoot, uBodyYaw, uAct);
float gaitPhase=uAnim*(uAct>1.0?10.5:6.6)*mix(0.91,1.09,soldierSeed())+soldierSeed()*6.2831853;
vec3 transformedNormal = mat3(instanceMatrix) * objectNormal;
transformedNormal.xz = rotY(transformedNormal.xz, uBodyYaw);
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
  transformedNormal = - transformedNormal;
#endif
`;
const UNIT_PROJECT = `
vec3 lp = mat3(instanceMatrix) * transformed;
vec2 footW = uFoot;
if (shotSubject.z > 0.0) {
  // 一騎を撮る3秒だけ、レンズと落馬地点を遮る兵を透かす。奥と両脇の隊列は残す。
  vec2 sight = cameraPosition.xz - shotSubject.xy;
  vec2 offset = footW - shotSubject.xy;
  float along = clamp(dot(offset,sight) / max(dot(sight,sight),0.01),0.0,1.0);
  vExit *= smoothstep(shotSubject.z,shotSubject.z+1.4,length(offset-along*sight));
}
vec2 pw = footW + rotY(lp.xz, uBodyYaw);
float bob = uAct * abs(sin(gaitPhase)) * 0.055;
vec3 wpos = vec3(pw.x, lp.y + demH(footW) + bob, pw.y);
if (uAct < 0.0 || vExit <= 0.0 || (aCohort < 0.0 && uRout.z <= 0.0 && uVis < 0.02)) wpos = vec3(0.0, -500.0, 0.0);
vec4 mvPosition = viewMatrix * vec4(wpos, 1.0);
gl_Position = projectionMatrix * mvPosition;
`;
function unitMaterials() {
  const uni = {
    uMarch: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    uExtent: { value: new THREE.Vector2() }, uLook: { value: new THREE.Vector3() },
    uVis: { value: 1 }, uRout: { value: new THREE.Vector3() },
  };
  const hook = (s) => {
    Object.assign(s.uniforms, SHARED, uni);
    // 不透明な大軍の描画順を保ったまま、去っていく兵と旗だけを段階的に薄くする。
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vExit;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vExit < 1.0 && vExit <= fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))))) discard;`);
  };
  const body = new THREE.MeshLambertMaterial({ vertexColors: true });
  body.onBeforeCompile = (s) => {
    hook(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float armor; attribute float stride;' + UNIT_PARS)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        float stepPhase = sin(gaitPhase);
        transformed.z += stride * stepPhase * 0.33 * uAct;
        transformed.y += max(0.0, stride * cos(gaitPhase)) * 0.11 * uAct;`)
      .replace('#include <color_vertex>', `vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, armor);
        #endif`)
      .replace('#include <defaultnormal_vertex>', UNIT_NORMAL)
      .replace('#include <project_vertex>', UNIT_PROJECT);
  };
  body.customProgramCacheKey = () => 'unit-body';
  const flag = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  flag.onBeforeCompile = (s) => {
    hook(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float flex;' + UNIT_PARS)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        transformed.z += sin(uTime * 3.2 + aRank * 50.0 + flex * 5.0 + position.y * 1.3) * 0.18 * flex;`)
      .replace('#include <defaultnormal_vertex>', UNIT_NORMAL)
      .replace('#include <project_vertex>', UNIT_PROJECT);
  };
  flag.customProgramCacheKey = () => 'unit-flag';
  return { uni, body, flag };
}

// ───────────────── 部隊の隊形 ─────────────────
function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const compactScreen = matchMedia('(max-width: 700px), (pointer: coarse) and (max-height: 600px)').matches;
const state = { scale: 1.6, labels: compactScreen ? 'major' : 'all' };
const armyGroup = new THREE.Group();
scene.add(armyGroup);
let VIS = []; // 部隊ごとの描画データ

// 倒れた兵（遺体）のプール
const fallenGeo = (() => { const g = footman('none'); g.rotateX(-Math.PI / 2); g.translate(0, 0.18, 0); return g; })();
let corpses = null, corpseN = 0;
function resetCorpses() {
  if (corpses) { scene.remove(corpses); corpses.dispose(); }
  const max = Math.ceil(UNITS.reduce((s, u) => s + u.n, 0) * 0.45) + 200;
  corpses = new THREE.InstancedMesh(fallenGeo, MAT.body, max);
  corpses.count = 0; corpseN = 0; corpses.frustumCulled = false;
  corpses.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  corpses.setColorAt(0, new THREE.Color());
  scene.add(corpses);
}
const _d = new THREE.Object3D(), _c = new THREE.Color();
function addCorpse(x, z, yaw, color) {
  if (corpseN >= corpses.instanceMatrix.count) return;
  _d.position.set(x, heightAt(x, z), z);
  _d.rotation.set(0, yaw, 0);
  _d.scale.setScalar(state.scale);
  _d.updateMatrix();
  corpses.setMatrixAt(corpseN, _d.matrix);
  _c.copy(color).multiplyScalar(0.7);
  corpses.setColorAt(corpseN, _c);
  corpseN++;
  corpses.count = corpseN;
  corpses.instanceMatrix.needsUpdate = true;
  corpses.instanceColor.needsUpdate = true;
}

function buildArmies() {
  const materials = new Set();
  armyGroup.traverse(o => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh) o.dispose();
    o.geometry.dispose();
    materials.add(o.material);
  });
  for (const material of materials) material.dispose();
  armyGroup.clear();
  VIS = [];
  const jm = [];
  let total = 0;
  const S = state.scale;
  const dummy = new THREE.Object3D();
  for (const unit of SIM.units) {
    const u = unit.def;
    const rnd = rand(unit.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const cx = unit.def0x(), cz = unit.def0z();
    const b = THREE.MathUtils.degToRad(u.face);
    const fx = Math.sin(b), fz = -Math.cos(b), rx = Math.cos(b), rz = Math.sin(b);
    const strength = unit.group ? unit.n0 : u.n;
    const lists = { yari: [], teppo: [], yumi: [], nimotsu: [], kiba: [], nob: [] };
    const base = unit.originalCohorts;
    const depth = Math.max(...base.map(g => Math.abs(g.lz)));
    const guards=base.filter(g=>g.formation && g.band==='honjin');
    // 複数の備の中間は通路になる。馬印は中央に近い旗本の組のそばに置く。
    const guard=guards.reduce((best,g)=>!best || Math.hypot(g.lx,g.lz)<Math.hypot(best.lx,best.lz)?g:best,null);
    const honjinAt = [unit.fixedHQ ? 0 : guard?.lx ?? 0, unit.fixedHQ ? 0 : guard?.lz ?? -depth, 10, 9];
    for (const group of base) {
      const count = group.cap, files = Math.ceil(Math.sqrt(count * 1.5));
      for (let person=0;person<count;person++) {
        const row=Math.floor(person/files), inRow=Math.min(files,count-row*files);
        const x=(person%files-(inRow-1)/2+(rnd()-0.5)*0.28)*1.35;
        const z=((Math.ceil(count/files)-1)/2-row+(rnd()-0.5)*0.24)*1.8;
        const foot=group.firstFoot===undefined?-1:group.firstFoot+person;
        const seat=group.formation ? Footsteps.seat(group,person) : {x,z};
        lists[group.role].push([seat.x,seat.z,(rnd()-0.5)*0.32,group.id,(person+0.5)/group.cap,foot]);
      }
      if (!group.formation || group===group.company.groups.find(g=>g.band==='honjin')) {
        lists.nob.push([0,0,0,group.id,0.001,group.firstFoot??-1]);
      }
    }
    const toWorld = (lx,lz) => {
      const x=cx-rx*lx+fx*lz,z=cz-rz*lx+fz*lz;
      return [x,heightAt(x,z),z];
    };
    const mats = unitMaterials();
    const armorCol = C(u.armor || '#3a302a');
    const flagCol = C(u.color);
    const add = (geoKey, list, ranks, colFn, sc, isFlag) => {
      if (!list.length) return;
      const g = GEO[geoKey].clone();
      g.setAttribute('aFoot', new THREE.InstancedBufferAttribute(Float32Array.from(list,p=>p[5]),1));
      g.setAttribute('aRank', new THREE.InstancedBufferAttribute(ranks, 1));
      g.setAttribute('aCohort', new THREE.InstancedBufferAttribute(Float32Array.from(list,p=>p[3]), 1));
      const mesh = new THREE.InstancedMesh(g, isFlag ? mats.flag : mats.body, list.length);
      const col = new THREE.Color();
      list.forEach((p, i) => {
        const [lx, lz] = p;
        dummy.position.set(lx, 0, lz);
        dummy.rotation.set(0, p[2], 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        colFn(col, i);
        mesh.setColorAt(i, col);
      });
      mesh.frustumCulled = false;
      armyGroup.add(mesh);
    };
    const vary = (base, amt) => (c) => { const t = 1 + (rnd() - 0.5) * amt; c.copy(base).multiplyScalar(t); };
    const rankLists = {};
    const soldierTypes = ['yari', 'teppo', 'yumi', 'nimotsu', 'kiba'];
    for (const t of soldierTypes) {
      const rk = new Float32Array(lists[t].map((p) => p[4]));
      rankLists[t] = rk;
      add(t, lists[t], rk, vary(armorCol, 0.35), S, false);
    }
    const foot = [...lists.yari, ...lists.teppo, ...lists.yumi];
    const footRk = new Float32Array([...rankLists.yari, ...rankLists.teppo, ...rankLists.yumi]);
    add('footFlag', foot, footRk, vary(flagCol, 0.12), S, true);
    add('horseFlag', lists.kiba, rankLists.kiba, vary(flagCol, 0.12), S, true);
    const nobRk = new Float32Array(lists.nob.map((p) => p[4]));
    add('nobPole', lists.nob, nobRk, (c) => c.set(1, 1, 1), 1 + (S - 1) * 0.5, false);
    add('nobFlag', lists.nob, nobRk, vary(flagCol, 0.08), 1 + (S - 1) * 0.5, true);
    if (!u.hidden) total += strength;
    // 本陣（大将と馬印）: 部隊とともに動く。陣幕は陣所に残る
    let anchorL = [0, 0];
    if (!u.hidden && (!u.alternateFormation || unit.command)) {
      const [hu, hv, hw, hd] = honjinAt;
      const corners = [[hu - hw, hv + hd], [hu + hw, hv + hd], [hu + hw, hv - hd], [hu - hw, hv - hd], [hu - hw, hv + hd]];
      for (let e = 0; e < 4; e++) {
        const [a0, b0] = corners[e], [a1, b1] = corners[e + 1];
        const len = Math.hypot(a1 - a0, b1 - b0), seg = Math.max(1, Math.ceil(len / 4));
        for (let s = 0; s < seg; s++) {
          if (e === 0 && Math.abs((s + 0.5) / seg - 0.5) < 0.12) continue;
          jm.push([toWorld(a0 + (a1 - a0) * s / seg, b0 + (b1 - b0) * s / seg), toWorld(a0 + (a1 - a0) * (s + 1) / seg, b0 + (b1 - b0) * (s + 1) / seg), flagCol]);
        }
      }
      anchorL = [hu, hv];
      const ug = umaGeo(u);
      ug.setAttribute('aFoot', new THREE.InstancedBufferAttribute(new Float32Array([-1]),1));
      ug.setAttribute('aRank', new THREE.InstancedBufferAttribute(new Float32Array([2]), 1));
      ug.setAttribute('aCohort', new THREE.InstancedBufferAttribute(new Float32Array([-1]), 1));
      const um = new THREE.InstancedMesh(ug, mats.body, 1);
      dummy.position.set(anchorL[0], 0, anchorL[1]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(Math.max(1.4, S * 1.1)); dummy.updateMatrix();
      um.setMatrixAt(0, dummy.matrix); um.setColorAt(0, flagCol); um.frustumCulled = false;
      armyGroup.add(um);
    }
    // 遠景用の色面は置かない（部隊の下に色の板が見えると不自然なため）
    VIS.push({ id: u.id, unitId: unit.id, label: !unit.group || unit.command, def: u, mats, armorCol, vis: u.hidden ? 0 : 1, anchorL });
  }
  // 陣幕
  const P = [], CC = [];
  const white = C('#e8e4da').convertSRGBToLinear();
  for (const [p0, p1, fc] of jm) {
    const lc = fc.clone().convertSRGBToLinear();
    for (const [y0, y1, cc] of [[0.15, 0.55, white], [0.55, 0.95, lc], [0.95, 1.6, white]]) {
      const q = [[p0[0], p0[1] + y0, p0[2]], [p1[0], p1[1] + y0, p1[2]], [p1[0], p1[1] + y1, p1[2]], [p0[0], p0[1] + y1, p0[2]]];
      for (const idx of [0, 1, 2, 0, 2, 3]) { P.push(...q[idx]); CC.push(cc.r, cc.g, cc.b); }
    }
  }
  const jg = new THREE.BufferGeometry();
  jg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  jg.setAttribute('color', new THREE.Float32BufferAttribute(CC, 3));
  jg.computeVertexNormals();
  armyGroup.add(new THREE.Mesh(jg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  document.getElementById('count').textContent = `兵 ${total.toLocaleString()} 人 ／ ${SIM.companies.filter(c=>!c.unit.hidden).length} 隊・${SIM.cohorts.filter(g=>!g.company.unit.hidden).length.toLocaleString()} 組`;
  resetCorpses();
  buildLabels();
}
function umaGeo(u) {
  const ps = [horseman(), part(new THREE.CylinderGeometry(0.08, 0.1, 9, 6), '#3b2a1a', 0, 1.2, 4.5, -1.5)];
  if (u.leaderMark === 'fan') ps.push(part(new THREE.CircleGeometry(1.9, 16, Math.PI * 0.15, Math.PI * 0.7), '#e8b828', 0, 1.2, 7.6, -1.5));
  else ps.push(part(new THREE.PlaneGeometry(1.4, 2.6), WHITE, 1, 1.95, 7.4, -1.5));
  return marchingBody(ps);
}

// 硝煙
const SMOKE_N = 8000;
const signalSite = ll2xz(136.4587, 35.3720);
const smoke = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SMOKE_N * 3), 3));
  g.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(SMOKE_N).fill(-1e9), 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(SMOKE_N).map(() => Math.random()), 1));
  g.setAttribute('aBig', new THREE.BufferAttribute(new Float32Array(SMOKE_N), 1));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNow: { value: 0 }, uPx: { value: 800 }, uTex: { value: new THREE.CanvasTexture(cv) } },
    vertexShader: `attribute float aBirth; attribute float aSeed; attribute float aBig; uniform float uNow; uniform float uPx; varying float vA;
      void main() {
        float age = uNow - aBirth;
        // aBig >= 2 は狼煙：細い柱のまま毎秒1.2mで高く昇り、上の方ほど風に流されて少し太る
        float nr = step(1.9, aBig), big = aBig * (1.0 - nr);
        float life = mix(160.0 + big * 300.0, 480.0, nr); float k = clamp(age / life, 0.0, 1.0);
        vec3 pS = vec3(sin(aSeed * 40.0) * k * 25.0 + k * 30.0, k * (20.0 + big * 40.0), cos(aSeed * 31.0) * k * 25.0);
        vec3 pN = vec3(k * k * 90.0 + sin(aSeed * 40.0 + age * 0.05) * (1.0 + k * 8.0), age * 1.2, k * k * 25.0 + cos(aSeed * 31.0) * (1.0 + k * 6.0));
        vec3 p = position + mix(pS, pN, nr);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float sz = mix(5.0 + (24.0 + big * 50.0) * sqrt(k), 5.0 + 26.0 * k, nr);
        gl_PointSize = min(512.0, sz * uPx / -mv.z);
        float a0 = mix((1.0 - k) * (0.42 + big * 0.2), pow(1.0 - k, 1.5) * 0.6, nr);
        vA = (age < 0.0 || age > life) ? 0.0 : a0 * min(1.0, age / 3.0);
      }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; void main() { float a = texture2D(uTex, gl_PointCoord).a * vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.86, 0.86, 0.84), a); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = 2;
  scene.add(pts);
  return { g, m, i: 0 };
})();
function puff(x, z, t, big = 0) {
  const i = smoke.i = (smoke.i + 1) % SMOKE_N;
  smoke.g.attributes.position.setXYZ(i, x, heightAt(x, z) + 2.5, z);
  smoke.g.attributes.aBirth.setX(i, t);
  smoke.g.attributes.aBig.setX(i, big);
  smoke.dirty = true;
}
function clearSmoke() { smoke.g.attributes.aBirth.array.fill(-1e9); smoke.dirty = true; }


// ───────────────── 樹木と集落 ─────────────────
const treeObstacles = [];
function buildTrees(img, grain) {
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const rnd = rand(1600);
  // 枝が段を作る針葉樹。頂点を増やすのは樹冠の輪郭だけにする。
  const profile = [[.25,2.2],[2.7,2.5],[1.35,5.0],[2.0,4.5],[.82,7.1],[1.24,6.6],[0,10.5]];
  const pineCrown = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 6);
  const leafCrown = new THREE.SphereGeometry(3.4, 8, 5);
  const crownPos = leafCrown.attributes.position;
  for (let i = 0; i < crownPos.count; i++) {
    const x = crownPos.getX(i), y = crownPos.getY(i), z = crownPos.getZ(i);
    const shape = 1 + .14 * Math.sin(1.8*x + 1.2*y) * Math.cos(z + .8*y);
    crownPos.setXYZ(i, x*shape + .15*y, y*.91 + .22*Math.sin(z), z*shape);
  }
  leafCrown.computeVertexNormals();
  const conifer = mergeGeometries([
    part(pineCrown, '#ffffff', 1, 0, 0, 0),
    part(new THREE.CylinderGeometry(0.25, 0.3, 2.5, 4), '#907860', 0, 0, 1.25, 0),
  ]);
  const broad = mergeGeometries([
    part(leafCrown, '#ffffff', 1, 0, 5.8, 0),
    part(new THREE.CylinderGeometry(0.3, 0.35, 3.5, 4), '#907860', 0, 0, 1.75, 0),
  ]);
  const CH = 6, chunks = {};
  const step = 13;
  for (let z = -SY / 2; z < SY / 2; z += step) {
    for (let x = -SX / 2; x < SX / 2; x += step) {
      const jx = x + rnd() * step, jz = z + rnd() * step;
      const ix = Math.floor((jx / SX + 0.5) * cv.width), iz = Math.floor((jz / SY + 0.5) * cv.height);
      const o = (iz * cv.width + ix) * 4;
      const R = px[o], G = px[o + 1], B = px[o + 2];
      // 水面も暗い緑に見える。青みの強い水面に幹を並べて流路を隠さない。
      if (B >= G * .93 && B > R * 1.14) continue;
      const forest = G > R * 1.02 && G < 110 && (R + G + B) < 215;
      const lone = !forest && rnd() < 0.0012;
      if (!forest && !lone) continue;
      if (forest && rnd() < 0.25) continue;
      const kind = (forest && G > R * 1.15) || rnd() < 0.35 ? 'c' : 'b';
      const key = kind + Math.floor((jx / SX + 0.5) * CH) + '_' + Math.floor((jz / SY + 0.5) * CH);
      (chunks[key] ||= []).push([jx, jz, R, G, B]);
    }
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const foliage = bodyMaterial();
  const tintCrown = foliage.onBeforeCompile;
  foliage.onBeforeCompile = (shader) => {
    tintCrown(shader);
    shader.uniforms.leafGrain = { value: grain };
    const varyings = 'varying vec3 treePoint; varying float treeDepth; varying float crown;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      treePoint = (instanceMatrix * vec4(position,1.0)).xyz;
      treeDepth = -mvPosition.z;
      crown = armor;
    `);
    shader.fragmentShader = varyings + 'uniform sampler2D leafGrain;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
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
  let count = 0;
  for (const [key, list] of Object.entries(chunks)) {
    const mesh = new THREE.InstancedMesh(key[0] === 'c' ? conifer : broad, foliage, list.length);
    list.forEach(([x, z, R, G, B], i) => {
      dummy.position.set(x, heightAt(x, z) - 0.5, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      const s = 0.7 + rnd() * 0.8;
      dummy.scale.set(s, s * (0.8 + rnd() * 0.5), s);
      treeObstacles.push({ x, z, base: dummy.position.y, top: dummy.position.y + 10.5 * dummy.scale.y, r: 3.9 * s });
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      col.setRGB((R + 21) / 255, (G + 26) / 255, (B + 13) / 255, THREE.SRGBColorSpace);
      mesh.setColorAt(i, col);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
    count += list.length;
  }
  document.getElementById('trees').textContent = `樹木 ${count.toLocaleString()} 本`;
}

function buildVillages() {
  const G = window.GEO;
  const house = mergeGeometries([
    part(box(8, 2.6, 5.5), '#8a7a62', 0, 0, 1.3, 0),
    part(roofGeo(9.2, 3.2, 6.6), '#ffffff', 1, 0, 2.6, 0),
  ]);
  const roads = Object.fromEntries(G.roads.map((r) => {
    const points = r.pts.map(([lo, la]) => ll2xz(lo, la));
    let length = 0;
    const segments = points.slice(1).map(([x, z], i) => {
      const [ax, az] = points[i], dx = x - ax, dz = z - az;
      const span = Math.hypot(dx, dz), start = length;
      length += span;
      return { ax, az, ux: dx / span, uz: dz / span, start, end: length };
    });
    return [r.name, segments];
  }));
  const rnd = rand(42);
  const items = [];
  for (const v of G.villages) {
    const [vx, vz] = ll2xz(v.lon, v.lat);
    const road = roads[v.along];
    let center = 0, nearest = Infinity;
    for (const s of road || []) {
      const along = THREE.MathUtils.clamp((vx - s.ax) * s.ux + (vz - s.az) * s.uz, 0, s.end - s.start);
      const d = Math.hypot(vx - s.ax - along * s.ux, vz - s.az - along * s.uz);
      if (d < nearest) { nearest = d; center = s.start + along; }
    }
    for (let i = 0; i < v.n; i++) {
      let x, z, ang;
      if (road) {
        const distance = THREE.MathUtils.clamp(center + (rnd() - .5) * 2 * v.r, 0, road[road.length-1].end);
        const s = road.find((s) => distance <= s.end);
        const offset = (i % 2 ? 1 : -1) * (9 + rnd() * 11);
        x = s.ax + (distance - s.start) * s.ux - offset * s.uz;
        z = s.az + (distance - s.start) * s.uz + offset * s.ux;
        ang = Math.atan2(s.ux, s.uz);
      } else {
        const a = rnd() * 6.28, d = Math.sqrt(rnd()) * v.r;
        x = vx + Math.cos(a) * d; z = vz + Math.sin(a) * d; ang = rnd() * 3.14;
      }
      items.push([x, z, ang]);
    }
  }
  const mesh = new THREE.InstancedMesh(house, MAT.body, items.length);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  items.forEach(([x, z, a], i) => {
    dummy.position.set(x, heightAt(x, z), z);
    dummy.rotation.set(0, a + Math.PI / 2, 0);
    dummy.scale.setScalar(0.9 + rnd() * 0.4);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    col.set('#7a6648').multiplyScalar(0.85 + rnd() * 0.3); // 茅葺き
    mesh.setColorAt(i, col);
  });
  scene.add(mesh);
}
function roofGeo(w, h, d) {
  const g = new THREE.BufferGeometry();
  const x = w / 2, z = d / 2;
  const v = [
    -x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0,
    x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0,
    -x, 0, -z, -x, 0, z, -x, h, 0, x, 0, z, x, 0, -z, x, h, 0,
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}


// ───────────────── シミュレーション（再生） ─────────────────
const HALF = { hx: SX / 2, hz: SY / 2 };
const STANDARD_SPEED = 60;
const play = { opts: { ...DEFAULT_OPTS }, speed: STANDARD_SPEED, playing: false, gameT: T_START, seeking: false, autoCam: true, weather: 'auto' };
let SIM = null, BRAIN = null;
const replayCache=ReplayPoints.cache();
const replayFiles=[]; // build.py が現行の戦況計算に対応する記録を挿入する。
function initialMarch(u) {
  const groups = u.originalCohorts;
  const width = Math.max(...groups.map(g => Math.abs(g.lx))) + 6;
  const depth = Math.max(...groups.map(g => Math.abs(g.lz))) + 6;
  return createMarch(u, width, depth);
}
function newSim() {
  replayCache.configure(play.opts);
  SIM = prepare(createSim(scenarioUnits(UNITS,play.opts), ll2xz, PARAMS, HALF));
  SIM.footwork=Footsteps.field(SIM.cohorts);
  SHARED.footMap.value?.dispose();
  const paths=SIM.footwork.paths;
  SHARED.footMap.value=new THREE.DataTexture(paths,256,paths.length/(4*256),THREE.RGBAFormat,THREE.FloatType);
  SHARED.footMap.value.needsUpdate=true;
  SIM.retarget = retarget;
  SIM.fallen=[];
  SIM.cardHistory=[];
  const armor=new Map(SIM.units.map(u=>[u,C(u.def.armor || '#3a302a')]));
  SIM.onCohortLoss=(g,n)=>{
    const rout = g.company.unit.routView;
    const age = rout ? SHARED.uAnim.value - rout.start : 0;
    if (rout && age >= 7.9) return;
    const x = rout ? g.routOrigin.x + rout.vx * age : g.x;
    const z = rout ? g.routOrigin.z + rout.vz * age : g.z;
    for(let i=0;i<n;i++){
      const seed=(g.id*79+g.lost-i)*1.618;
      const f={x:x+Math.sin(seed*13)*4,z:z+Math.cos(seed*9)*3,yaw:seed,color:armor.get(g.company.unit)};
      if (g.firstFoot!==undefined) {
        const at=4*(g.firstFoot+g.n+i);
        f.x=SIM.footwork.paths[at+2]+(rout?rout.vx*age:0);
        f.z=SIM.footwork.paths[at+3]+(rout?rout.vz*age:0);
      }
      drawFallen(f,SIM.fallen.length);SIM.fallen.push(f);
    }
  };
  BRAIN = makeBrain(play.opts);
  SIM.listeners.push(onEvent);
  for (const u of SIM.units) u.march = initialMarch(u);
  play.gameT = SIM.t;
}
function simStep() {
  // 飛ばした区間の描画時計は共通の換算で進め、どの再生倍率でも同じ途中記録を使う。
  if (play.seeking) SHARED.uAnim.value += SIM_DT / 60;
  stepSim(SIM, BRAIN);
  Footsteps.stepField(SIM.footwork,SIM_DT,heightAt);
  SHARED.footMap.value.needsUpdate=true;
  for (const u of SIM.units) {
    if (u.hidden && !u.used) continue;
    if (u.hidden && !u.march.deployed) {
      u.march = initialMarch(u);
      u.march.deployed = true;
    }
    // 小西・宇喜多は退路でも実際の組の位置を描き、画面上の秒数で兵や旗を消さない。
    const followRanks = u.id === 'konishi' || u.group?.id === 'ukita';
    if (!followRanks && !u.routView && u.order.type === 'flee' && SIM.fired.has('rout:' + u.id)) {
      const heading = Math.atan2(u.order.x - u.x, u.order.z - u.z);
      u.routView = { start: SHARED.uAnim.value, heading, vx: (u.individualSteps?1.3:4.8) * Math.sin(heading), vz: (u.individualSteps?1.3:4.8) * Math.cos(heading) };
      for (const g of u.cohorts) {
        g.routOrigin = { x: g.px, z: g.pz, yaw: g.prevYaw ?? g.yaw, rankYaw: g.prevRankYaw };
      }
      // 馬印と名札も兵が走り始めた地点から運ぶ。
      for (const p of u.march.points) { p.px = p.x; p.pz = p.z; }
    }
    if (!u.routView) stepMarch(u.march, u, SIM_DT);
  }
  // 島津陣の鉄砲組のうち、逃げてきた兵に近い列から順に煙が上がる。
  const volleyAge = SIM.t - SIM.flags.campVolleyAt;
  if (volleyAge >= 0 && volleyAge < 8) {
    const lead = SIM.cohorts[SIM.flags.campGroups[0]];
    const distance = g => Math.hypot(g.x - lead.x, g.z - lead.z);
    const rifles = SIM.byId.shimazu.cohorts.filter(g => g.n && g.role === 'teppo').sort((a,b) => distance(a)-distance(b));
    const group = rifles[volleyAge / SIM_DT % rifles.length];
    if (group) puff(group.x, group.z, SIM.t);
  }
  // 硝煙
  for (const u of SIM.units) {
    if (u.status === 'gone' || u.routView || !u.shooters.length) continue;
    const count = Math.min(3, u.shooters.length);
    for (let i = 0; i < count; i++) {
      if (Math.random() > 0.6) continue;
      const group = u.shooters[(SIM.t / SIM_DT + i) % u.shooters.length];
      puff(group.x, group.z, SIM.t);
    }
  }
  if (SIM.flags.cannon && SIM.t - SIM.flags.cannon < 900 && Math.random() < 0.25) {
    const u = SIM.byId.ishida; puff(u.x + 60, u.z + (Math.random() - 0.5) * 80, SIM.t, 1);
  }
  // 狼煙：途切れない柱になるよう、毎ステップ時刻をずらして数粒ずつ出す
  if (SIM.flags.noroshi && SIM.t - SIM.flags.noroshi < 1200) {
    const [x, z] = signalSite;
    for (let i = 0; i < 4; i++) puff(x + (Math.random() - 0.5) * 2, z + (Math.random() - 0.5) * 2, SIM.t - i * 0.5, 2);
  }
  if ((SIM.t-T_START)%ReplayPoints.interval===0 && !replayCache.has(SIM.t)) captureReplayPoint();
}
function drawFallen(f) {
  addCorpse(f.x,f.z,f.yaw,f.color);
}
function spawnCorpses() { SIM.fallen.forEach(drawFallen); }

// 離脱の刻みでは生還した兵を街道に残し、義弘の最後の声を見届ける。
// 離脱後の兵数計算は進めたまま、最後の台詞の間は退路の出口に義弘の姿を残す。
const departing = u => u.id === 'shimazu' && (SIM.flags.escapeAt === SIM.t ||
  (activeScene && cameraScene?.event.id === 'shimazu_escape'));
let uploadedSim=null, uploadedTick=-1, uploadedSeek=-1;
let crowdGameT=0, crowdSampleTime=0;
let quietSamples;
function followsRoadColumn(u) {
  return u.order.type==='path' || SIM.flags.chasing?.[u.id] ||
    (SIM.flags.route && (u.id==='shimazu' || u.id==='toyohisa'));
}
function fillCrowdHistory(data,start,x,z,yaw) {
  for (let j=0;j<CROWD_SAMPLES;j++) {
    const i=start+j*64*4;
    data[i]=x; data[i+1]=z; data[i+2]=yaw; data[i+3]=0;
  }
}
function updateCrowdHistory(a,rate,reset) {
  const height=Math.ceil(SIM.cohorts.length/64)*CROWD_SAMPLES;
  let tex=SHARED.crowdMap.value;
  if (!tex || tex.image.height!==height) {
    tex?.dispose();
    tex=new THREE.DataTexture(new Float32Array(64*height*4),64,height,THREE.RGBAFormat,THREE.FloatType);
    SHARED.crowdMap.value=tex;
    quietSamples=new Uint8Array(64*height/CROWD_SAMPLES);
    reset=true;
  }
  // 同じ画面上の反応時間を等速・早送りで使う。停止中とシーク中は過去の列を進めない。
  const clock=SHARED.crowdTime, head=SHARED.crowdHead;
  if (reset) {
    clock.value=0; crowdSampleTime=0; head.value=0;
  } else if (rate>0) {
    clock.value+=Math.max(0,Math.min(1,(play.gameT-crowdGameT)/rate));
  }
  crowdGameT=play.gameT;
  const elapsed=clock.value-crowdSampleTime;
  const count=Math.floor(elapsed/CROWD_INTERVAL);
  SHARED.crowdPhase.value=elapsed/CROWD_INTERVAL-count;
  if (!reset && count===0) return;
  const data=tex.image.data, stride=64*4;
  const fieldApproach=1-Math.exp(-CROWD_INTERVAL/1.8);
  const roadApproach=1-Math.exp(-CROWD_INTERVAL/1.2);
  for (const g of SIM.cohorts) {
    const start=((g.id>>6)*CROWD_SAMPLES*64+(g.id%64))*4;
    const rout=g.company.unit.routView && g.routOrigin;
    const x=rout?rout.x:g.px+(g.x-g.px)*a, z=rout?rout.z:g.pz+(g.z-g.pz)*a;
    const yaw=rout?rout.rankYaw:g.prevRankYaw+shortTurn(g.rankYaw-g.prevRankYaw)*a;
    if (reset) {
      fillCrowdHistory(data,start,x,z,yaw);
      quietSamples[g.id]=CROWD_SAMPLES;
      continue;
    }
    const prev=start+head.value*stride;
    const active=rout?0:g.phase==='contact'?1:THREE.MathUtils.smoothstep(Math.hypot(g.x-g.px,g.z-g.pz),0.02,0.75);
    const onRoad=followsRoadColumn(g.company.unit);
    const approach=onRoad?roadApproach:fieldApproach;
    let fx=data[prev], fz=data[prev+1], facing=data[prev+2], strength=data[prev+3];
    for (let j=1;j<=count;j++) {
      const i=start+((head.value+j)%CROWD_SAMPLES)*stride;
      const dx=x-fx, dz=z-fz, distance=Math.hypot(dx,dz), turn=shortTurn(yaw-facing);
      // 接近戦の押し引きは歩く速度で追う。長い行軍で開いた距離だけ徐々に歩幅を広げる。
      const pace=onRoad ? 2.0+Math.max(0,distance-8)*1.1 : 1.65+Math.max(0,distance-20)*0.62;
      const fraction=distance<0.02?1:Math.min(approach,pace*CROWD_INTERVAL/distance);
      if (!rout) {
        fx+=dx*fraction; fz+=dz*fraction;
        facing+=Math.abs(turn)<0.001?turn:turn*approach;
      }
      const walking=rout?0:Math.max(active,THREE.MathUtils.smoothstep(distance,0.02,2));
      strength+=(walking-strength)*(walking>strength?0.16:0.25);
      const still=walking===0 && strength<0.002 && distance<0.02 && Math.abs(turn)<0.001;
      quietSamples[g.id]=still?Math.min(CROWD_SAMPLES,quietSamples[g.id]+1):0;
      data[i]=fx; data[i+1]=fz; data[i+2]=facing;
      data[i+3]=strength<0.002?0:strength;
    }
  }
  head.value=(head.value+count)%CROWD_SAMPLES;
  crowdSampleTime+=count*CROWD_INTERVAL;
  tex.needsUpdate=true;
}
function shortTurn(angle) { return angle-2*Math.PI*Math.round(angle/(2*Math.PI)); }
let lastSpreadTime=0;
function updateCohortMap(a, rate) {
  SHARED.cohortAlpha.value=a;
  const reset=uploadedSim!==SIM || uploadedSeek!==seekVersion;
  updateCrowdHistory(a,rate,reset);
  if (uploadedSim===SIM && uploadedTick===SIM.t && uploadedSeek===seekVersion) return;
  const h=Math.ceil(SIM.cohorts.length/64);
  let tex=SHARED.cohortMap.value;
  if(!tex || tex.image.height!==h) {
    if(tex)tex.dispose();
    tex=new THREE.DataTexture(new Float32Array(192*h*4),192,h,THREE.RGBAFormat,THREE.FloatType);
    SHARED.cohortMap.value=tex;
  }
  const data=tex.image.data;
  const blend=1-Math.exp(-Math.max(0,SHARED.crowdTime.value-lastSpreadTime)/0.8);
  lastSpreadTime=SHARED.crowdTime.value;
  let deployed=false;
  for(const g of SIM.cohorts) {
    const i=g.id*12, u=g.company.unit;
    if (!reset && data[i+7]===0 && g.n && u.status!=='gone') {
      const start=((g.id>>6)*CROWD_SAMPLES*64+g.id%64)*4;
      fillCrowdHistory(SHARED.crowdMap.value.image.data,start,g.px,g.pz,g.prevRankYaw);
      quietSamples[g.id]=CROWD_SAMPLES;
      deployed=true;
    }
    data[i]=g.px;data[i+1]=g.pz;data[i+2]=g.x;data[i+3]=g.z;
    data[i+4]=g.prevRankYaw;data[i+5]=g.prevYaw??g.yaw;data[i+6]=g.yaw;
    data[i+7]=u.status==='gone' && !u.routView && !departing(u)?0:g.n/g.cap;
    // 接敵・後退した組だけ列をほどく。街道では接敵した先頭にも後続の列を残す。
    const engaged=g.phase==='contact' || g.phase==='fall';
    const spread=u.routView?1:followsRoadColumn(u)?(engaged?0.60:0.22):(engaged?1:0.35);
    const previous=data[i+8];
    data[i+8]=reset || previous<0 || Math.abs(spread-previous)<0.01 ? spread : previous+(spread-previous)*blend;
    data[i+9]=g.cohesion;data[i+10]=g.rankYaw;
    if (quietSamples[g.id]===CROWD_SAMPLES && !u.routView && g.phase!=='contact' &&
        g.x===g.px && g.z===g.pz && g.rankYaw===g.prevRankYaw) data[i+8]=-1;
    data[i+11]=0;
    if (g.routOrigin && u.routView) {
      data[i]=g.routOrigin.x; data[i+1]=g.routOrigin.z;
      data[i+4]=g.routOrigin.rankYaw; data[i+5]=g.routOrigin.yaw; data[i+6]=u.routView.heading;
      data[i+11]=1+u.routView.start;
    }
  }
  tex.needsUpdate=true;uploadedSim=SIM;uploadedTick=SIM.t;uploadedSeek=seekVersion;
  if (deployed) SHARED.crowdMap.value.needsUpdate=true;
}
// 煙は直近に発生したものだけを記録する。樹木や人形のメッシュは再利用する。
function captureReplayPoint() {
  const attrs=smoke.g.attributes, smokePoints=[];
  for (let i=0;i<SMOKE_N;i++) {
    const born=attrs.aBirth.getX(i);
    if (SIM.t-born<=480 && born<=SIM.t) smokePoints.push([i,attrs.position.getX(i),attrs.position.getZ(i),born,attrs.aBig.getX(i)]);
  }
  replayCache.save(SIM.t,ReplayPoints.pack(SIM,{anim:SHARED.uAnim.value,smokePoints,smokeIndex:smoke.i}));
}
function restoreReplayPoint(buffer) {
  const visual=ReplayPoints.unpack(buffer,SIM,hex=>new THREE.Color(hex));
  SHARED.uAnim.value=visual.anim;
  SHARED.footMap.value.needsUpdate=true;
  for (const [i,x,z,t,big] of visual.smokePoints) {
    smoke.i=(i+SMOKE_N-1)%SMOKE_N; puff(x,z,t,big);
  }
  smoke.i=visual.smokeIndex;
  spawnCorpses();
  for (const [i,info] of SIM.cardHistory) addHistoryEntry(info,SIM.log[i]);
}
let seekVersion = 0;
async function seek(t, interactive = true) {
  const version = ++seekVersion;
  openingSkips = 0;
  cameraScene = null;
  manualCamera = false;
  trackingRetreat = false;
  $('dispatch').hidden = true;
  $('summary').hidden = true;
  fly = null;
  pendingCards.length = 0;
  highlightLeft = 0;
  closeCard();
  clearTalks();
  play.seeking = true;
  // 停止中の同じ場面を履歴から読み直すときは、その時点の兵と戦況を再利用する。
  replayCache.configure(play.opts);
  const point=replayCache.nearest(t,t<SIM.t?T_START:SIM.t);
  let buffer;
  const historical=Object.keys(DEFAULT_OPTS).every(k=>play.opts[k]===DEFAULT_OPTS[k]);
  const after=point?.t ?? (t<SIM.t?T_START:SIM.t);
  const file=historical && typeof DecompressionStream!=='undefined' &&
    replayFiles.findLast(entry=>entry.t>after && entry.t<=t);
  if (point || file) {
    let loadedFile=false;
    if (file) {
      try {buffer=await ReplayPoints.readFile(file.path);loadedFile=true;}
      catch { /* 同梱記録が読めないときも、手元の戦況から進める。 */ }
    }
    if (!buffer && point) buffer=await replayCache.read(point);
    if (version!==seekVersion) return false;
    if (loadedFile) replayCache.save(file.t,new Blob([buffer]));
  }
  let restoredTime;
  if (buffer || t < SIM.t || t === T_START) {
    resetCorpses(); clearSmoke();
    const oldShape = SIM.units.map(u => u.id).join(',');
    newSim();
    if (SIM.units.map(u => u.id).join(',') !== oldShape) {
      selectedArmy = null;
      $('info').hidden = true;
      buildArmies();
    }
    logEl.replaceChildren();
    if (buffer) { restoreReplayPoint(buffer); restoredTime = SIM.t; }
  }
  while (SIM.t < t && !SIM.over) {
    const deadline = performance.now() + 24;
    do {
      simStep();
    } while (SIM.t < t && !SIM.over && (!interactive || performance.now() < deadline));
    play.gameT = SIM.t;
    if (interactive && SIM.t < t && !SIM.over) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (version !== seekVersion) return false;
    }
  }
  // 年表の先読みより先へ飛んだときは、到着した戦況から続きを計算する。
  if (forecast.through < SIM.t) {
    const seed = restoredTime === SIM.t ? buffer : await ReplayPoints.pack(SIM, {}).arrayBuffer();
    if (version !== seekVersion) return false;
    if (forecast.through < SIM.t) buildMarkers(seed);
  }
  for (const v of VIS) v.vis = Number(SIM.byId[v.unitId].status !== 'gone');
  play.gameT = SIM.t;
  uploadedSim=null;
  play.seeking = false;
  return true;
}

// ───────────────── イベント表示 ─────────────────
const cardEl = document.getElementById('card'), logEl = document.getElementById('log');
let activeScene = null;
// 勝敗を動かす場面の出だしだけ、標準再生を実時間3秒間、4分の3の速さにする。
const highlightEvents = new Set(['kobaya_betray', 'kobaya_early', 'shimazu_shoot', 'konishi_flee', 'ukita_flee']);
const retreatMessages = new Set(['breakout', 'breakout_ieyasu', 'pursuit', 'sutegamari', 'sute_first', 'sute_again',
  'ii_wound', 'honda_fall', 'chojuin', 'toyohisa_stand', 'toyohisa_die', 'shimazu_escape']);
let highlightLeft = 0;
const pendingCards = [];
const openingOrder = ['intro', 'intro_night', 'fuwa', 'hidetada', 'otsu'];
let openingSkips = 0;
function evInfo(e) {
  if (e.id === 'west_win' && e.withdrawal) return EVENTS.west_win_withdrawal;
  if (e.id === 'ieyasu_withdraw' && e.fallBackMeters) {
    const info = EVENTS[e.id], meters = Math.round(e.fallBackMeters / 10) * 10;
    return { ...info, body: '本陣を約' + meters + 'm下げても小早川と毛利が追いすがり、立て直せない。家康は残る兵をまとめて戦場から退く。' };
  }
  if (e.id === 'kobaya_west' && e.pincer) return EVENTS.kobaya_west_pincer;
  if (e.displaced && (e.id === 'kobaya_breakthrough' || e.id === 'east_line_crack')) {
    const info = EVENTS[e.id], ids = ['kobayakawa',...e.displaced];
    const names = e.displaced.map(id=>SIM.byId[id].name+'隊').join('・');
    return { ...info, focus: ids, who: ids, body: names + 'が持ち場を離れた。' + info.body };
  }
  if (EVENTS[e.id]) return EVENTS[e.id];
  if (e.id.startsWith('gone:')) {
    // 潰走を経ずに消えた（全滅した）部隊
    const u = SIM.byId[e.unit];
    if (e.fled || SIM.fired.has('rout:' + u.id) || u.hidden || ['shimazu', 'toyohisa', 'gamo'].includes(u.id) || ROUT_EVENTS[u.id]) return null;
    return { title: `${u.name}隊、壊滅`, tag: '戦況', focus: [u.id], slow: true, body: `${u.name}隊は最後まで踏みとどまり、討ち死にした（死傷 約${Math.round(u.killed).toLocaleString()}人）。` };
  }
  if (e.id.startsWith('rout:')) {
    const u = SIM.byId[e.unit];
    if (ROUT_EVENTS[u.id] || u.id === 'shimazu' || u.id === 'toyohisa') return null;
    return routText(SIM, e);
  }
  return null;
}
let dispatchTimer;
function addHistoryEntry(info,e) {
  const li = document.createElement('li');
  li.className = 'tag-' + info.tag;
  li.innerHTML = `<time>${hhmm(e.t)}</time>${info.title}`;
  li.onclick = async () => {
    const replayEnding = SIM.over;
    if (await seek(e.t)) {
      showCard(info, e, null, true);
      if (replayEnding) setPlaying(true);
    }
  };
  logEl.prepend(li);
}
function onEvent(e) {
  const info=evInfo(e);
  if (!info) return;
  SIM.cardHistory.push([SIM.log.length-1,info]);
  addHistoryEntry(info,e);
  if (play.seeking || (e.id === 'otsu' && openingSkips === 4)) return;
  const highlight = highlightEvents.has(e.id);
  if (highlight) {
    highlightLeft = 3;
    // 直前の無言の戦況札から、陣際での発砲や敗走の瞬間へ直接つなぐ。
    if (activeScene?.info.shot === 'front' && !talks.length && !pendingCards.length) activeScene.finish();
  }
  if (info.brief || (highlight && activeScene)) {
    const notice = $('dispatch');
    notice.textContent = highlight && !notice.hidden && notice.dataset.at === String(e.t)
      ? notice.textContent + ' ／ ' + info.title : info.title;
    notice.dataset.at = String(e.t);
    notice.hidden = false;
    clearTimeout(dispatchTimer);
    dispatchTimer = setTimeout(() => { notice.hidden = true; }, 3200);
    if (info.brief) return;
  }
  // 退き口が続く場合の戦果一覧は、戦後の終幕を閉じたときに開く。
  const conclude = e.id === 'west_win' || e.id === 'draw' ||
    (e.id === 'east_win' && !SIM.flags.breakoutAt) || (e.id === 'finale' && SIM.flags.breakoutAt);
  const totals = conclude ? sideTotals(SIM) : null;
  // 隊列の位置が肝心な三場面は、追手がその場所にいるうちに映す。直前の解説は履歴から再生できる。
  if (activeScene && (e.impact || e.rearGroup != null)) {
    pendingCards.length = 0;
    clearTalks();
    closeCard();
  }
  if (!activeScene) showCard(info, e, totals);
  else {
    pendingCards.push({ info, e, totals });
  }
}
// 出来事カードは短いナレーションだけ。台詞は戦場の武将の頭上に、吹き出しで順番に出す
const CARD_FACES = Object.fromEntries(UNITS.flatMap((u) => [[u.id, u], ...(ZK_PEOPLE[u.id] ?? []).map((p) => [p.id, { ...u, ...p }])]));
const PERSON_UNIT = Object.fromEntries(Object.entries(ZK_PEOPLE).flatMap(([u, ps]) => ps.map((p) => [p.id, u])));
const talkEl = document.createElement('div');
talkEl.id = 'talk';
document.body.appendChild(talkEl);
const talks = [];
const TALK_TIME_SCALE = 1.3;
function clearTalks() { talks.length = 0; talkEl.replaceChildren(); }
// 台詞の長さに応じて一人ずつ出し、前の台詞も次の台詞が終わるまで読めるように残す。
function queueTalk(info, e) {
  const lines = LINES[e.id];
  if (!lines?.length) return 0;
  const unitOf = (who) => (CARD_FACES[who] ? PERSON_UNIT[who] ?? who : null);
  const named = lines.map(([who]) => unitOf(who));
  const fallback = (info.who ?? []).map(unitOf).find(Boolean) ?? info.focus?.[0];
  const scale = info.talkTimeScale ?? TALK_TIME_SCALE;
  let t = 900;
  const items = lines.map(([who, say, visiting], i) => {
    // 独立した部隊のない使者や家臣は、やり取りの相手のそばで話す。
    let unit = visiting ?? e.speakerUnit ?? named[i];
    for (let k = 1; !unit && k < lines.length; k++) unit = named[i - k] ?? named[i + k];
    unit = unit ?? fallback;
    const d = CARD_FACES[who] ?? SUPPORTING_SPEAKERS[who];
    const el = document.createElement('div');
    el.className = `talk${say.startsWith('（') ? ' think' : ''}${d ? ' ' + d.side : ''}`;
    el.innerHTML = (d ? `<img src="img/faces/${d.portrait ?? who + '.jpg'}" alt="">` : `<i>${who.slice(0, 1)}</i>`)
      + `<div class="tb"><b>${d ? d.name : who}</b><span>${say}</span></div>`;
    let pointer;
    if (e.speakerGroup != null) {
      el.classList.add('guard-call');
      pointer = document.createElement('span');
      pointer.className = 'guard-pointer';
      pointer.setAttribute('aria-hidden', 'true');
      pointer.appendChild(document.createElement('i'));
      el.appendChild(pointer);
    }
    el.hidden = true;
    talkEl.appendChild(el);
    const dur = Math.max(800, Math.max(3840, say.length * 192) * scale - (info.lineTrimMs ?? 0));
    const it = { el, unit, pointer, bubble: el.querySelector('.tb'), t0: t, t1: t + dur };
    t += dur + 350 * scale;
    return it;
  });
  const start = performance.now();
  const fadeAt = start + items.at(-1).t1 + 1800 * scale;
  talks.push({ event: e, items, start, fadeAt, end: fadeAt + 1200 });
  return fadeAt + 1200 - start;
}
// 話し手を映す。近くで渡り合っている相手（同じやり取りの別の話し手）がいれば一緒に収める。
// 備えに分かれた軍勢は、戦っている備え（なければ相手に近い先陣の二つ）だけを映して、ぶつかり合いを見せる
function talkShot(it, its) {
  const pos = (id) => SIM.byId[id];
  const partners = [...new Set(its.map((o) => o.unit))].filter((id) => id && id !== it.unit && pos(id) && pos(it.unit)
    && Math.hypot(pos(id).x - pos(it.unit).x, pos(id).z - pos(it.unit).z) < 1500);
  const frontOf = (id, others) => {
    const u = pos(id);
    if (!u?.parts) return [id];
    const live = u.parts.filter((p) => p.status !== 'gone');
    const fighting = live.filter((p) => p.fighting);
    if (fighting.length) return fighting.map((p) => p.id);
    if (!others.length || !live.length) return [id];
    const ox = others.reduce((a, o) => a + pos(o).x, 0) / others.length, oz = others.reduce((a, o) => a + pos(o).z, 0) / others.length;
    return live.sort((p, q) => Math.hypot(p.x - ox, p.z - oz) - Math.hypot(q.x - ox, q.z - oz)).slice(0, 2).map((p) => p.id);
  };
  return [...frontOf(it.unit, partners), ...partners.flatMap((id) => frontOf(id, [it.unit]))];
}
function followingRetreat() {
  if (!play.autoCam || !SIM?.flags.route) return false;
  const scene = cameraScene?.event;
  const t = scene?.t ?? SIM.t;
  return t >= SIM.flags.breakoutT && scene?.id !== 'kubi' && scene?.id !== 'finale' &&
    (SIM.flags.kubiT == null || t < SIM.flags.kubiT);
}
// 最後の吹き出しを出すフレームで、次の台詞を待つためのロックを解く。
function camLocked(now = performance.now()) {
  const talk = talks[0];
  return play.autoCam && !!talk && now < talk.start + talk.items.at(-1).t0;
}
// 可視範囲から外れた声は、戦場の表示領域の中心から話者へ向かう直線と端の交点に置く。
function talkPosition(anchor, x0, x1, y0, y1) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (!anchor) return { x: cx, y: cy };
  tmp.set(anchor.x, anchor.y, anchor.z).applyMatrix4(camera.matrixWorldInverse);
  const depth = -tmp.z;
  const focal = innerHeight * camera.projectionMatrix.elements[5] / 2;
  const dx = tmp.x * focal + Math.max(0, depth) * (innerWidth / 2 - cx);
  const dy = -tmp.y * focal + Math.max(0, depth) * (innerHeight / 2 - 34 - cy);
  const hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
  if (depth > 0 && Math.abs(dx) <= hw * depth && Math.abs(dy) <= hh * depth) {
    return { x: cx + dx / depth, y: cy + dy / depth };
  }
  // カメラの後方でも左右を反転させず、真横（深度ゼロ）でも有限の座標を返す。
  if (Math.abs(dx) + Math.abs(dy) < 1e-6) return { x: cx, y: y1, edge: 'horizontal' };
  if (Math.abs(dx) * hh > Math.abs(dy) * hw && dx !== 0) {
    return { x: dx > 0 ? x1 : x0, y: cy + dy * hw / Math.abs(dx), edge: 'side' };
  }
  return { x: dy ? cx + dx * hh / Math.abs(dy) : cx, y: dy < 0 ? y0 : y1, edge: 'horizontal' };
}
// 発話枠は画面内に収めつつ、線の先は名札でなく地上の発話組に固定する。
function placeGuardCall(it, anchor, x, y, w, h, limits) {
  const point = tmp.copy(anchor).project(camera);
  const px = (point.x + 1) * innerWidth / 2, py = (1 - point.y) * innerHeight / 2;
  const { left, right, top, bottom } = limits;
  it.pointer.hidden = point.z < -1 || point.z > 1 || px < left || px > right || py < top || py > bottom;
  if (it.pointer.hidden) return { x, y };
  const lord = labels.find(l => l.V.unitId === 'shimazu').el.getBoundingClientRect();
  const guard = labels.find(l => l.V.unitId === it.unit).el.getBoundingClientRect();
  const clamp = THREE.MathUtils.clamp;
  const overlap = (cx, by, r) => Math.max(0, Math.min(cx+w/2,r.right+6) - Math.max(cx-w/2,r.left-6)) *
    Math.max(0, Math.min(by,r.bottom+6) - Math.max(by-h,r.top-6));
  const above = Math.min(py-36, guard.width ? guard.top-8 : py-36);
  // 上に空きがなければ横か下へ。義弘や分遣隊の名札にかぶらない候補を優先する。
  const positions = [[px,above], [px-w/2-30,py+h/2], [px+w/2+30,py+h/2], [px,py+h+32]];
  let best = Infinity;
  for (const [cx,by] of positions) {
    const bx = clamp(cx, left+w/2, right-w/2), bottomY = clamp(by, top+h, bottom);
    const cost = overlap(bx,bottomY,lord) + overlap(bx,bottomY,guard) +
      Math.hypot(bx-cx,bottomY-by);
    if (cost < best) { x = bx; y = bottomY; best = cost; }
  }
  // 顔絵と台詞で高さが違う。透明な余白で線を途切れさせず、白い台詞枠まで結ぶ。
  const bubble = it.bubble;
  const bubbleLeft = x - w/2 + bubble.offsetLeft, bubbleTop = y - h + bubble.offsetTop;
  const fromX = clamp(px, bubbleLeft + 4, bubbleLeft + bubble.offsetWidth - 4);
  const fromY = clamp(py, bubbleTop, bubbleTop + bubble.offsetHeight);
  // 話者に重なる別の組の札を譲らせる。追手や本隊の札は兵が見える位置にずらす。
  if (guard.width) {
    const left = Math.min(px - 8, guard.left), right = Math.max(px + 8, guard.right);
    const top = Math.min(py - 8, guard.top), bottom = Math.max(py + 8, guard.bottom);
    for (const label of labels) {
      if (!label.V.label || label.V.unitId === it.unit || label.el.style.display === 'none') continue;
      const r = label.el.getBoundingClientRect();
      if (r.right <= left || r.left >= right || r.top >= bottom || r.bottom <= top) continue;
      if (label.V.def.hidden) { label.el.style.display = 'none'; continue; }
      const besideBubble = r.left < x + w/2 && r.right > x - w/2;
      const below = Math.max(bottom + 12, besideBubble ? y + 8 : 0);
      const above = Math.min(top - 12, besideBubble ? y-h-8 : top) - r.height;
      const target = below + r.height <= limits.bottom ? below : above;
      label.el.style.transform = `translateY(${target-r.top}px) ` + label.el.style.transform;
    }
  }
  const dx = px-fromX, dy = py-fromY;
  it.pointer.style.left = (fromX-x+w/2) + 'px';
  it.pointer.style.top = (fromY-y+h) + 'px';
  it.pointer.style.width = Math.hypot(dx,dy) + 'px';
  it.pointer.style.transform = `rotate(${Math.atan2(dy,dx)}rad)`;
  return { x, y };
}
function updateTalk(alpha) {
  const time = performance.now();
  while (talks.length && time > talks[0].end) {
    const finished = talks.shift();
    for (const it of finished.items) it.el.remove();
    if (finished.event.id === 'yoshitsugu' && cameraScene?.event === finished.event &&
        play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
      frameAfterYoshitsugu();
      if (activeScene) activeScene.closingFlight = fly;
    }
    if (finished.event.id === 'ukita_flee' && cameraScene?.event === finished.event &&
        play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
      const column = advancingOnSasao(SIM.flags.sasaoAdvance?.id);
      if (column?.order.target === 'ishida') {
        cardEl.hidden = true;
        cameraScene.shot = 'sasao';
        frameSasao(column);
        activeScene.closingFlight = fly;
      }
    }
    if (finished.event.id === 'bento' && play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
      // 広家の独白が消えてから南宮山を離れ、交戦中の平地を見渡して場面を結ぶ。
      cardEl.hidden = true;
      const front = ['otani', 'ukita', 'fukushima', 'konishi', 'shimazu', 'ishida', 'kuroda']
        .filter(id => !isBroken(SIM.byId[id]));
      focusUnits(front, 1500, 0.43, 2.2, true);
      activeScene.closingFlight = fly;
    }
  }
  if (activeScene && !talks.length && !(fly && fly === activeScene.closingFlight) && (cardEl.hidden ||
      ((play.playing || SIM.over) && time >= activeScene.readyAt))) activeScene.finish();
  controls.enabled = !camLocked(time);
  const talk = talks[0];
  if (!talk) return;
  const now = time - talk.start, placed = [];
  // 吹き出しを置ける範囲：左の出来事一覧・右のパネル・上のカード・下の再生バーを避ける
  const box = (id) => { const el = document.getElementById(id); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width > 0 ? r : null; };
  const lg = box('log'), pn = box('panel'), cd = box('card'), tl = box('timeline');
  const left = lg?.right ?? 0, right = pn?.left ?? innerWidth;
  const top = cd && innerWidth > 900 ? cd.bottom + 6 : detailTop + 6;
  const bottom = cd && innerWidth <= 900 ? cd.top - 6 : (tl?.top ?? innerHeight) - 16;
  const place = talk.event.place;
  const fixedAnchor = place && { x: place.x, y: heightAt(place.x, place.z) + 22, z: place.z };
  const its = talk.items;
  for (let i = its.length - 1; i >= 0; i--) {
    const it = its[i], next = its[i + 1];
    const end = next ? next.t1 : talk.fadeAt - talk.start;
    const signal = cameraScene?.shot === 'signal' && cameraScene.event === talk.event;
    if (now < it.t0 || ((signal || cameraScene?.shot === 'ridge') && next && now >= next.t0)) {
      it.el.hidden = true; continue;
    }
    if (!it.shown) {
      it.shown = true;
      if (talk.event.id === 'shimazu_alone' && it.unit === 'toyohisa' &&
          cameraScene?.event === talk.event && play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
        frameShimazuCouncil();
      }
      // 話し始めにカメラを話し手へ寄せる（自分でカメラを動かしている間は寄せない）
      if (!place && play.autoCam && !followingRetreat() && cameraScene?.event === talk.event && SIM.byId[it.unit]) {
        if (signal && !manualCamera && !draggingMap && !movementKeys.size) {
          if (it.unit === 'kobayakawa') focusMountain(['kobayakawa', 'wakisaka']);
          if (it.unit === 'mori') focusMountain(EVENTS.bento.focus);
        } else if (!cameraScene.shot && !EVENTS[talk.event.id]?.cam && talk.event.id !== 'shimazu_alone') {
          // 複数の陣が関わる会話は、話者が替わっても相手の陣を画面に残す。
          const cast = EVENTS[talk.event.id]?.focus ?? [];
          focusUnits([...new Set([...cast, ...talkShot(it, its)])], 520, 0.55, 1.4, true);
        }
      }
    }
    it.el.hidden = false;
    it.el.classList.toggle('gone', now > end); // 消える時はフェードで
    const unitLabel = labels.find(l => l.V.label && l.V.id === it.unit);
    let anchor = fixedAnchor ?? unitLabel?.anchor;
    if (cameraScene?.event === talk.event && activeScene?.retreatLead > 0 && !manualCamera && play.autoCam) {
      const focus = talk.event.impact ?? talk.event.rear;
      if (talk.event.impact && impactActor?.root.visible) anchor = impactActor.root.position.clone().add(new THREE.Vector3(0,5.4,0));
      else if (focus) anchor = { x: focus.x, y: heightAt(focus.x,focus.z)+17, z: focus.z };
    }
    if (it.pointer) {
      const group = SIM.cohorts[talk.event.speakerGroup];
      const x = group.n ? THREE.MathUtils.lerp(group.px, group.x, alpha) : place.x;
      const z = group.n ? THREE.MathUtils.lerp(group.pz, group.z, alpha) : place.z;
      anchor = new THREE.Vector3(x, heightAt(x,z) + 2, z);
    }
    const w = it.el.offsetWidth, h = it.el.offsetHeight;
    const x0 = right - left >= w ? left + w / 2 : w / 2;
    const x1 = right - left >= w ? right - w / 2 : innerWidth - w / 2;
    const pos = talkPosition(anchor, x0, x1, top + h, Math.max(top + h, bottom));
    let { x, y } = pos;
    if (signal || cameraScene?.shot === 'nangu') {
      const label = unitLabel?.el.getBoundingClientRect();
      if (label?.width && label.top - 8 - h >= top) y = Math.min(y, label.top - 8);
    }
    it.el.classList.toggle('off', !!pos.edge);
    for (const p of placed) {
      if (Math.abs(p.x - x) < (p.w + w) / 2 && y > p.y - p.h && y - h < p.y) {
        if (pos.edge === 'horizontal') {
          const gap = (p.w + w) / 2 + 6;
          const fitsLeft = p.x - gap >= x0, fitsRight = p.x + gap <= x1;
          if (fitsLeft || fitsRight) {
            x = fitsLeft && (!fitsRight || x < p.x) ? p.x - gap : p.x + gap;
            continue;
          }
        }
        const above = p.y - p.h - 6;
        y = above - h >= top ? above : Math.min(bottom, p.y + h + 6);
      }
    }
    if (it.pointer) {
      const bounds = { left: x0-w/2, right: x1+w/2, top, bottom: Math.max(top+h,bottom) };
      ({ x, y } = placeGuardCall(it, anchor, x, y, w, h, bounds));
    }
    if (cameraScene?.shot === 'ridge' && it.unit === 'kobayakawa') {
      // 問鉄砲への返答は、視線の先にいる家康の名札を空けて置く。
      const hq = labels.find(l => l.V.id === 'ieyasu').el.getBoundingClientRect();
      if (hq.width && x+w/2 > hq.left && x-w/2 < hq.right && y > hq.top && y-h < hq.bottom) {
        if (hq.top-8-h >= top) y = hq.top-8;
        else if (hq.bottom+8+h <= bottom) y = hq.bottom+8+h;
      }
    }
    placed.push({ x, y, w, h });
    it.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}
function showCard(info, e, totals = null, fromHistory = false) {
  const extra = e.id === 'shimazu_escape' && e.n !== undefined ? `<p class="num">戦場を離れた島津勢：約${e.n}人</p>` : '';
  // 札は「もしも」「異説」の分岐だけに出す。史実・通説・逸話の区別は図鑑の側に任せる
  const branch = info.tag === 'もしも' || info.tag === '異説' ? `<i class="tag tag-${info.tag}">${info.tag}</i>` : '';
  cardEl.innerHTML = `<div class="meta"><time>${hhmm(e.t)}　${koku(e.t)}</time>${branch}</div>
    <h2>${info.title}</h2>${info.cine ? `<div class="cine-wrap">${cardMaps(info.map)}<p class="cine-copy">${info.body}</p></div>` : info.map ? `<div class="withmap">${cardMaps(info.map)}<div class="map-copy"><p>${info.body}</p>${extra}</div></div>` : `<p>${info.body}</p>${extra}`}
    <div class="card-actions"><span role="status"></span><button type="button">次に進む</button></div>`;
  cardEl.classList.toggle('wide', !!info.map);
  cardEl.classList.toggle('cine', !!info.cine);
  cardEl.classList.toggle('opening-map', openingOrder.includes(e.id));
  runCardAnim(cardEl);
  // 動く地図の間は控えめな「スキップ」。終わったら押したくなる「次へ」に変える
  const nextBtn = cardEl.querySelector('.card-actions button'), cineFig = cardEl.querySelector('[data-cine]');
  if (cineFig) {
    nextBtn.textContent = 'スキップ';
    nextBtn.className = 'skip';
  }
  cardEl.hidden = false;
  cardEl.scrollTop = 0;
  cameraScene = { event: e, shot: info.shot };
  manualCamera = false;
  if (play.autoCam) focusEvent(info, e);
  const talkTime = queueTalk(info, e);
  const finish = () => {
    closeCard();
    if (totals) showSummary(totals);
    const next = pendingCards.shift();
    if (next) showCard(next.info, next.e, next.totals);
  };
  // 戦場では、台詞とその余韻が終わればクリックを待たず次の出来事へ進む。
  const readTime = talkTime || Math.max(9000, info.body.length * 110);
  const now = performance.now();
  const readUntil = now + readTime;
  const closingShot = e.id === 'bento' ? 2.2 : e.id === 'ukita_flee' ? 1.8 : 0;
  const scene = { info, eventTime: e.t, finish, readyAt: cineFig ? Infinity : readUntil,
    paceUntil: Math.max(readUntil, cineFig ? now + Number(cineFig.dataset.end) * 1000 + 2500 : 0),
    closingShot };
  activeScene = scene;
  scene.retreatLead = retreatMessages.has(e.id) ? 3 : 0;
  // 履歴から開き直すときも、動き出す時刻にだけ減速を合わせる。
  if (e.t === SIM.t && highlightEvents.has(e.id)) highlightLeft = 3;
  if (cineFig) cineFig.addEventListener('cine-end', () => {
    nextBtn.textContent = '次へ';
    nextBtn.className = 'next';
    scene.readyAt = performance.now() + 2500;
    scene.paceUntil = Math.max(readUntil, scene.readyAt);
  }, { once: true });
  nextBtn.onclick = () => {
    if (!fromHistory && cardEl.classList.contains('opening-map') && nextBtn.classList.contains('skip')) {
      if (e.id === 'intro') openingSkips = 0;
      openingSkips = openingOrder[openingSkips] === e.id ? openingSkips + 1 : 0;
      clearTalks();
      finish();
      // 空白の時間だけ通常のシミュレーションで送る。出来事の時刻・戦況・履歴は通常再生と共通。
      while (!activeScene && !SIM.over) simStep();
      play.gameT = SIM.t;
      return;
    }
    // 解説はすぐに閉じる。発話中なら最後のフェードで updateTalk が次の場面へ送る。
    cardEl.hidden = true;
    if (!talks.length) finish();
  };
}
function closeCard() {
  activeScene = null;
  cardEl.hidden = true;
}
// 合戦の結果：両軍の比較、勝敗を動かした武将（押すと図鑑）、図鑑ともしもへの案内
const SUMMARY_KEY = [
  ['ieyasu', { E: '勝者。直属の3万は最後まで温存した', W: '敗れて江戸へ退く', D: '決着つかず、陣を引く' }],
  ['kobayakawa', { E: '寝返りで勝敗を決めた', W: '動きが勝敗を分けた', D: '最後まで迷い続けた' }],
  ['otani', { E: '裏切りを読み、最後まで戦った', W: '小早川の裏切りを退けた', D: '持ち場を守り抜いた' }],
  ['shimazu', { E: '敵中を突破して薩摩へ', W: '鬼島津の名を残した', D: '最後まで陣を崩さなかった' }],
  ['ishida', { E: '西軍を率い、敗れて斬首', W: '西軍を勝利に導いた', D: '笹尾山を守り抜いた' }],
];
function showSummary(T) {
  showVariants();
  try { localStorage.setItem(clearKey, '1'); } catch { /* 今回の解放状態は画面に残る。 */ }
  const w = SIM.result?.winner, key = w === 'E' ? 'E' : w === 'W' ? 'W' : 'D';
  const head = w === 'E' ? '東軍の勝利' : w === 'W' ? '西軍の勝利' : '決着つかず';
  const span = SIM.result ? Math.round((SIM.result.t - 8 * 3600) / 360) / 10 : null;
  const max = Math.max(T.W.n0, T.E.n0);
  const side = (k, name) => {
    const n0 = T[k].n0, killed = Math.min(n0, T[k].killed), left = n0 - killed;
    return `<div class="sm-side ${k}"><h3>${name}</h3>
      <div class="sm-bar" title="兵 ${n0.toLocaleString()} 人"><i class="left" style="width:${(left / max * 100).toFixed(1)}%"></i><i class="lost" style="width:${(killed / max * 100).toFixed(1)}%"></i></div>
      <dl><dt>兵数</dt><dd>${Math.round(n0).toLocaleString()}</dd><dt>死傷</dt><dd class="lost">${Math.round(killed).toLocaleString()}</dd><dt>残った兵</dt><dd>${Math.round(left).toLocaleString()}</dd></dl></div>`;
  };
  const people = SUMMARY_KEY.map(([id, txt]) => {
    const d = CARD_FACES[id];
    return `<button type="button" class="sm-face ${d.side}" data-zk="${id}" title="${d.name}（図鑑で読む）"><img src="img/faces/${d.portrait ?? id + '.jpg'}" alt=""><b>${d.name}</b><small>${txt[key]}</small></button>`;
  }).join('');
  const el = document.getElementById('summary');
  el.className = 'win-' + key;
  el.innerHTML = `<button class="x" title="閉じる">×</button>
    <p class="sm-kicker">慶長5年9月15日　関ヶ原</p>
    <h2>${head}</h2>
    <p class="sm-when">${SIM.result ? `決着 ${hhmm(SIM.result.t)}（${koku(SIM.result.t)}）・開戦からおよそ${span}時間` : '日没までに決着はつかなかった'}</p>
    <div class="sm-sides">${side('W', '西軍')}<span class="sm-vs">対</span>${side('E', '東軍')}</div>
    <p class="caveat">死傷はこの再現での数。史料では西軍約8千、東軍約4千などとされ、諸説ある。</p>
    <h4>この戦いを動かした武将</h4>
    <div class="sm-people">${people}</div>
    <div class="sm-actions">
      <button type="button" class="sm-zukan">武将図鑑で、この日の武将たちを読む ▶</button>
      <button type="button" class="sm-again">条件を変えてもう一度（もしも）</button>
    </div>`;
  el.hidden = false;
  el.querySelector('.x').onclick = () => { el.hidden = true; };
  el.querySelectorAll('[data-zk]').forEach((b) => { b.onclick = () => zukan.open(b.dataset.zk); });
  el.querySelector('.sm-zukan').onclick = () => zukan.open();
  el.querySelector('.sm-again').onclick = () => {
    el.hidden = true;
    requestAnimationFrame(() => {
      const toggle = $('panelToggle');
      if (toggle.offsetWidth && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
      $('variantToggle').open = true;
      const box = $('variants');
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      box.querySelector('select').focus({ preventScroll: true });
      box.classList.remove('sm-flash'); void box.offsetWidth; box.classList.add('sm-flash');
    });
  };
}

// ───────────────── 名札 ─────────────────
const labelLayer = document.getElementById('labels');
const preview = document.getElementById('officer-preview');
let previewLabel = null;
function hideOfficer() {
  if (previewLabel) previewLabel.removeAttribute('aria-describedby');
  previewLabel = null;
  preview.hidden = true;
}
function positionOfficer(rect) {
  const gap = 8, width = preview.offsetWidth, height = preview.offsetHeight;
  const left = rect.right + gap + width <= innerWidth ? rect.right + gap : rect.left - width - gap;
  preview.style.left = Math.max(gap, Math.min(left, innerWidth - width - gap)) + 'px';
  preview.style.top = Math.max(gap, Math.min(rect.top, innerHeight - height - gap)) + 'px';
}
function previewOfficer(el, def) {
  if (previewLabel === el) return;
  hideOfficer();
  const profile = officerProfile(def);
  if (!profile) return;
  previewLabel = el;
  el.setAttribute('aria-describedby', preview.id);
  preview.innerHTML = `<strong>${def.name}</strong>${profile}`;
  preview.hidden = false;
  loadOfficerPortrait(preview, def);
  positionOfficer(el.getBoundingClientRect());
}
addEventListener('blur', hideOfficer);
addEventListener('keydown', (e) => { if (e.key === 'Escape') hideOfficer(); });
let labels = [];
function buildLabels() {
  hideOfficer();
  labelLayer.innerHTML = '';
  labels = VIS.map((V) => {
    const u = V.def;
    if (!V.label) {
      const el = document.createElement('span');
      el.className = 'formation-banner';
      el.style.setProperty('--c', u.color);
      el.setAttribute('aria-hidden', 'true');
      labelLayer.appendChild(el);
      return { V, el };
    }
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.unit = V.unitId;
    el.setAttribute('aria-label', u.name + 'の解説');
    el.className = 'lbl';
    el.style.setProperty('--c', u.color);
    el.innerHTML = `<i class="sd"></i><b>${u.armyLabel || u.name}</b><span class="n"></span><em><u></u></em>`;
    el.onpointerenter = (e) => { if (e.pointerType !== 'touch') previewOfficer(el, u); };
    el.onfocus = () => { if (el.matches(':focus-visible')) previewOfficer(el, u); };
    el.onpointerleave = el.onblur = () => { if (previewLabel === el) hideOfficer(); };
    el.onclick = () => { hideOfficer(); select(V); };
    labelLayer.appendChild(el);
    return { V, el, title: el.querySelector('b'), sd: el.querySelector('.sd'), n: el.querySelector('.n'), bar: el.querySelector('u'), last: '' };
  });
}
function updateUnitLabel(L, u, st) {
  // 分遣時に指揮官が決まる隊も、再生・巻き戻しともにその時点の名で表示する。
  const title = L.V.def.armyLabel || u.name;
  if (L.title.textContent !== title) {
    L.title.textContent = title;
    L.el.setAttribute('aria-label', u.name + 'の解説');
  }
  const key = u.side + st + (u.side !== u.origSide ? 't' : '') + (u.order.type === 'aloof' ? 'a' : '') + (u.order.type === 'idle' ? 'i' : '') + (u.fighting ? 'f' : '');
  if (key !== L.last) {
    L.last = key;
    L.el.className = `lbl ${u.side} ${st} ${u.side !== u.origSide ? 'turn' : ''} ${u.fighting && !st ? 'fight' : ''} ${u.order.type === 'idle' ? 'idle' : ''}`;
    L.sd.textContent = u.side === 'W' ? '西' : '東';
    L.sd.title = u.side !== u.origSide ? '寝返り' : SIDE[u.side];
  }
  L.n.textContent = st === 'gone' ? (u.id === 'shimazu' ? '離脱' : u.id === 'toyohisa' ? '討死' : u.hidden ? '全滅' : '潰走') : Math.round(u.n).toLocaleString();
  L.bar.style.width = (Math.max(0, u.n / u.n0) * 100).toFixed(0) + '%';
}
const tmp = new THREE.Vector3();
function updateLabels(a) {
  const w = innerWidth, h = innerHeight, camPos = camera.position;
  const column = play.autoCam && !manualCamera && cameraScene?.shot === 'sasao' && cameraScene.column;
  for (const L of labels) {
    const V = L.V;
    const army = SIM.byId[V.id], u = SIM.byId[V.unitId];
    const st = (V.label ? army : u).status;
    if (V.label) updateUnitLabel(L, army, st === 'gone' || st === 'rout' ? st : '');
    if (u.hidden && !u.used) { L.el.style.display = 'none'; continue; }
    const men = u.hidden && Cohorts.center(u, a);
    let [ax, az] = men ? [men.x, men.z] : marchPosition(u.march, V.anchorL[0], V.anchorL[1], a);
    const rout = V.mats.uni.uRout.value;
    ax += rout.x * rout.z; az += rout.y * rout.z;
    L.anchor ??= new THREE.Vector3();
    L.anchor.set(ax, heightAt(ax, az) + (u.hidden ? 8 : V.label ? 40 : 12), az);
    tmp.copy(L.anchor);
    const d = camPos.distanceTo(tmp);
    tmp.project(camera);
    const minor = army.n0 < 3000 && d > 3500;
    const hide = tmp.z > 1 || state.labels === 'none' || (state.labels === 'major' && minor) ||
      (column && V.id !== 'ishida' && V.id !== column) ||
      (u.routView ? rout.z >= 7 : st === 'gone' && V.vis < 0.05);
    if (hide || Math.abs(tmp.x) > 1.2 || Math.abs(tmp.y) > 1.2) {
      L.el.style.display = 'none';
      if (previewLabel === L.el) hideOfficer();
      continue;
    }
    L.el.style.display = '';
    const sc = THREE.MathUtils.clamp(2600 / d, 0.6, 1.15) * (V.label ? 0.8 : 1);
    L.el.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px, ${(-tmp.y * 0.5 + 0.5) * h}px) translate(-50%, -100%) scale(${sc})`;
    L.el.style.zIndex = String(100000 - Math.round(d));
  }
  if (previewLabel) positionOfficer(previewLabel.getBoundingClientRect());
}
let selectedArmy = null;
function updateArmyInfo() {
  const panel = document.getElementById('info');
  if (panel.hidden || !selectedArmy) return;
  const u = SIM.byId[selectedArmy], parts = (u.parts || [u]).filter(p => p.status !== 'gone');
  const groups = parts.flatMap(p => p.cohorts).filter(g => g.n);
  const teams = new Set(groups.map(g => g.company));
  const count = phase => groups.filter(g => g.phase === phase).length;
  panel.querySelector('.strength').textContent = parts.reduce((n,p) => n+p.n,0).toLocaleString() + ' 人（士気 ' + Math.round(Math.max(0,u.morale)*100) + '）';
  panel.querySelector('.formation').textContent = teams.size + ' 隊・' + groups.length + ' 組';
  panel.querySelector('.contact').textContent = '交戦 ' + count('contact') + ' ／ 後退 ' + count('fall') + ' ／ 再集合 ' + count('rally') + ' ／ 復帰中 ' + count('return') + ' 組';
}
function select(V) {
  selectedArmy = V.id;
  const d = V.def, u = SIM.byId[V.id];
  const p = document.getElementById('info');
  const tags = [d.betray ? '<i class="tag b">合戦中に寝返り</i>' : '', d.idle ? '<i class="tag i">戦わず</i>' : ''].join('');
  p.innerHTML = `<button class="x" title="閉じる">×</button><div class="hd ${d.side}"><span class="side">${SIDE[d.side]}</span><h2>${u.name}</h2>${tags}</div>
    ${officerProfile(d)}
    <dl><dt>兵数（通説）</dt><dd>${d.n.toLocaleString()}</dd><dt>いま</dt><dd class="strength"></dd><dt>編成</dt><dd class="formation"></dd><dt>組の動き</dt><dd class="contact"></dd><dt>陣所</dt><dd>${d.place}</dd></dl>
    <p>${d.note}</p><p class="caveat">位置・兵数は通説に基づく概略。</p>
    <button id="goto">この隊へ寄る</button> <button id="toZukan">図鑑で読む</button>`;
  p.hidden = false;
  updateArmyInfo();
  loadOfficerPortrait(p, d);
  p.querySelector('.x').onclick = () => { p.hidden = true; };
  document.getElementById('goto').onclick = () => { takeCameraControl(); focusUnits([V.id], 420); };
  document.getElementById('toZukan').onclick = () => zukan.open(V.id);
}

// ───────────────── 視点 ─────────────────
let fly = null;
// カードを閉じても場面は続く。次の出来事かシークで視点を引き渡す。
let cameraScene = null;
let manualCamera = false;
function takeCameraControl() {
  if (!camLocked()) manualCamera = true;
  fly = null;
}
const movementKeys = new Set();
let draggingMap = false;
const editingControl = (el) => el?.isContentEditable || el?.matches?.('select, input, textarea');
addEventListener('keydown', (e) => {
  if (!['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code) || e.ctrlKey || e.metaKey || e.altKey ||
      e.isComposing || editingControl(e.target) || camLocked()) return;
  e.preventDefault();
  movementKeys.add(e.code);
  takeCameraControl();
});
addEventListener('keyup', (e) => movementKeys.delete(e.code));
addEventListener('focusin', (e) => { if (editingControl(e.target)) movementKeys.clear(); });
function releaseCameraInputs() {
  movementKeys.clear();
  draggingMap = false;
}
addEventListener('blur', releaseCameraInputs);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseCameraInputs(); });
controls.addEventListener('start', () => { draggingMap = true; takeCameraControl(); });
controls.addEventListener('end', () => { draggingMap = false; });
renderer.domElement.addEventListener('pointercancel', () => { draggingMap = false; });

function moveCamera(dt) {
  if (camLocked()) movementKeys.clear();
  if (!movementKeys.size) return;
  const forward = Number(movementKeys.has('KeyW')) - Number(movementKeys.has('KeyS'));
  const right = Number(movementKeys.has('KeyD')) - Number(movementKeys.has('KeyA'));
  if (!forward && !right) return;
  fly = null;
  const heading = controls.getAzimuthalAngle();
  const speed = THREE.MathUtils.clamp(controls.getDistance() * 0.45, 5, 2200);
  const step = speed * dt / Math.hypot(forward, right);
  const dx = (right * Math.cos(heading) - forward * Math.sin(heading)) * step;
  const dz = (-right * Math.sin(heading) - forward * Math.cos(heading)) * step;
  const eye = camera.position;
  const dy = heightAt(eye.x + dx, eye.z + dz) - heightAt(eye.x, eye.z);
  eye.x += dx; eye.y += dy; eye.z += dz;
  controls.target.x += dx; controls.target.y += dy; controls.target.z += dz;
}

renderer.domElement.addEventListener('dblclick', (e) => {
  if (camLocked()) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const cursor = new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1,
                                   1 - (e.clientY - rect.top) / rect.height * 2);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(cursor, camera);
  const hit = ray.intersectObject(terrain, false)[0];
  if (!hit) return;
  takeCameraControl();
  const offset = camera.position.clone().sub(controls.target);
  offset.setLength(THREE.MathUtils.clamp(hit.distance * 0.5, controls.minDistance, controls.maxDistance));
  flyCam(offset.add(hit.point), hit.point, 0.65);
});
function flyCam(p1, t1, dur = 2.2, arc = null) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, k: 0, dur, arc }; }
function presetFrom(lon, lat, eyeH, lookLon, lookLat) {
  const [x, z] = ll2xz(lon, lat), [lx, lz] = ll2xz(lookLon, lookLat);
  flyCam(new THREE.Vector3(x, heightAt(x, z) + eyeH, z), new THREE.Vector3(lx, heightAt(lx, lz), lz));
}
const PRESETS = {
  overview: () => presetFrom(136.4990, 35.3560, 2100, 136.4630, 35.3640),
  east: () => presetFrom(136.4830, 35.3640, 500, 136.4620, 35.3660),
  south: () => presetFrom(136.4750, 35.3300, 2400, 136.4650, 35.3620),
  top: () => presetFrom(136.4800, 35.3600, 7600, 136.4800, 35.3602),
  ishida: () => presetFrom(136.4537, 35.3745, 120, 136.4710, 35.3650),
  matsuo: () => presetFrom(136.4547, 35.3466, 60, 136.4600, 35.3610),
  ieyasu: () => presetFrom(136.5010, 35.3636, 240, 136.4700, 35.3658),
  nangu: () => presetFrom(136.5066, 35.3498, 40, 136.4800, 35.3660),
  road: () => presetFrom(136.47537, 35.36290, 4.7, 136.47503, 35.36285),
};
// カメラから見た横・縦・奥行きで範囲を測る。左右の操作欄とカードを除いた
// 実画面に、手前の部隊も奥の部隊も収まる距離と注視点を求める。
function fieldFrame(eye) {
  const right = new THREE.Vector3(eye.z, 0, -eye.x).normalize();
  const up = new THREE.Vector3().crossVectors(eye, right);
  const bounds = new THREE.Box3(), projected = new THREE.Vector3();
  function add(x, z, lift = 0) {
    tmp.set(x, heightAt(x, z) + lift, z);
    bounds.expandByPoint(projected.set(tmp.dot(right), tmp.dot(up), tmp.dot(eye)));
  }
  function addUnit(u, a = 1) {
    if (u.parts && u.def.alternateFormation) {
      for (const p of u.parts) if (p.status !== 'gone') addUnit(p, a);
      return;
    }
    const points = u.hidden ? u.cohorts.filter(g => g.n) : u.march.points;
    for (const p of points) add(THREE.MathUtils.lerp(p.px, p.x, a), THREE.MathUtils.lerp(p.pz, p.z, a));
    add(u.x, u.z, 36);
  }
  function fit(minDistance, frameY = 0.52, margin = 35, labelPadding = 0) {
    const c = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(projected);
    const left = logEl.getBoundingClientRect().right, rightEdge = $('panel').getBoundingClientRect().left || innerWidth;
    const card = cardEl.getBoundingClientRect(), above = innerWidth > 900 ? card.bottom : detailTop;
    const below = innerWidth <= 900 && !cardEl.hidden ? card.top : $('timeline').getBoundingClientRect().top;
    const width = Math.max(80, rightEdge - left - 2 * labelPadding) / innerHeight;
    const height = Math.max(80, below - above) / innerHeight;
    const cx = (left + rightEdge - innerWidth) / innerHeight;
    const cy = 1 - 2 * (above + (below - above) * frameY) / innerHeight;
    const depth = size.z / 2, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(minDistance, depth + Math.max(
      ((size.x / 2 + margin) / tan + Math.abs(cx) * depth) / width,
      ((size.y / 2 + margin) / tan + Math.abs(cy) * depth) / (height * 2 * Math.min(frameY, 1 - frameY))));
    const target = right.clone().multiplyScalar(c.x - cx * distance * tan)
      .addScaledVector(up, c.y - cy * distance * tan).addScaledVector(eye, c.z);
    return { target, position: target.clone().addScaledVector(eye, distance) };
  }
  return { add, addUnit, fit };
}
const battleEye = new THREE.Vector3(0.86, 0.75, 0.32).normalize();
function focusUnits(ids, minDist = 600, frameY = 0.5, dur = 2.2, front = false, eye = battleEye) {
  const us = ids.map(id => SIM.byId[id]).filter(Boolean).flatMap(u => {
    if (!u.parts) return [u];
    const onField = u.parts.filter(p => p.status !== 'gone');
    const fighting = front ? onField.filter(p => p.fighting) : [];
    return fighting.length ? fighting : onField.length ? onField : [u.flag];
  });
  if (!us.length) return;
  const frame = fieldFrame(eye);
  for (const u of us) frame.addUnit(u);
  const { target, position } = frame.fit(minDist, frameY);
  flyCam(position, target, dur);
}
function focusGround(cx, cz, d, frameY, dur) {
  const pitch = 0.62, brg = 1.92; // 東南東から
  const t = new THREE.Vector3(cx, heightAt(cx, cz), cz);
  const p = t.clone().add(new THREE.Vector3(Math.sin(brg) * Math.cos(pitch) * d, Math.sin(pitch) * d, -Math.cos(brg) * Math.cos(pitch) * d));
  if (frameY !== 0.5) {
    const up = new THREE.Vector3(-Math.sin(brg) * Math.sin(pitch), Math.cos(pitch), Math.cos(brg) * Math.sin(pitch));
    const offset = (frameY - 0.5) * 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    t.addScaledVector(up, offset); p.addScaledVector(up, offset);
  }
  flyCam(p, t, dur);
}
// 吉継の最期から笹尾山まで北を画面の上に保ち、視線は平行移動と寄り引きでつなぐ。
const southernEye = new THREE.Vector3(0, 1.45, 1).normalize();
function frameSouthernFront(from) {
  const frame = fieldFrame(southernEye);
  frame.add(from.x, from.z, 22);
  const { position, target } = frame.fit(380, 0.60, 35, 65);
  flyCam(position, target, 1.5);
}
function frameAfterYoshitsugu() {
  const frame = fieldFrame(southernEye);
  frame.addUnit(SIM.byId.ishida);
  frame.addUnit(SIM.byId.shimazu);
  const { position, target } = frame.fit(680, 0.54, 40, 72);
  flyCam(position, target, 1.15);
}
// 笹尾山の馬印を奥に残し、転進した隊が進んだ分だけ画角を詰める。
function advancingOnSasao(preferredId) {
  const hq = SIM.byId.ishida, first = SIM.byId[preferredId];
  const approaching = u => u?.side === 'E' && u.order.target === hq.id && !isBroken(u) &&
    Math.hypot(u.x - hq.x, u.z - hq.z) > u.r + hq.r + 100 && u.z > hq.z;
  if (approaching(first)) return first;
  // 高速再生で先陣がすでに麓に着いたときは、まだ南から進んでいる後続を映す。
  return SIM.units.filter(approaching).sort((a, b) => b.z - a.z)[0] ?? first;
}
function frameSasao(column) {
  const frame = fieldFrame(southernEye);
  frame.addUnit(SIM.byId.ishida);
  if (column) {
    frame.addUnit(column);
    cameraScene.column = column.id;
    cameraScene.columnAt = { x: column.x, z: column.z };
  }
  const { position, target } = frame.fit(620, 0.55, 40, 80);
  flyCam(position, target, 1.8);
}
function frameRout(army, atCamp = false, pursuerId) {
  const frame = fieldFrame(southernEye);
  const parts = (army.parts ?? [army]).filter(p => p.status !== 'gone');
  const main = army.flag ?? army;
  if (cameraScene.shot === 'rout') cameraScene.routAt = { x: main.x, z: main.z };
  for (const unit of parts) {
    frame.addUnit(unit);
    for (const g of unit.cohorts) if (g.n) frame.add(g.x, g.z);
  }
  const opponents = parts.flatMap(p => p.contacts).filter(u => u.side !== army.side && u.status !== 'gone');
  const distance = u => Math.min(...parts.map(p => Math.hypot(u.x-p.x, u.z-p.z)));
  const enemy = SIM.byId[pursuerId] ?? opponents.sort((a,b) => distance(a)-distance(b))[0];
  if (enemy) frame.addUnit(enemy);
  if (atCamp) frame.addUnit(SIM.byId.shimazu);
  const origin = Cohorts.center(main) ?? main;
  const [exitX, exitZ] = main.retreat;
  const length = Math.hypot(exitX-origin.x, exitZ-origin.z) || 1;
  const exit = { x: origin.x + 200*(exitX-origin.x)/length, z: origin.z + 200*(exitZ-origin.z)/length };
  frame.add(exit.x, exit.z);
  const line = parts.flatMap(p => p.cohorts).find(g => g.n && g.phase === 'contact' &&
    SIM.cohorts[g.contactWith]?.company.unit === enemy);
  const stragglers = atCamp || cameraScene.event.id === 'konishi_pressure';
  const lead = stragglers ? SIM.cohorts[SIM.flags.campGroups?.[0]] : null;
  cameraScene.guide = { front: cameraScene.guide?.front ?? (line && { x: line.x, z: line.z }), exit: lead ?? exit };
  $('front-guide').textContent = cameraScene.shot === 'rout' ? '戦列が崩れた地点' : '交戦中の前列';
  $('exit-guide').textContent = lead ? '先に退いた小西勢' : army.id === 'konishi' ? '↖ 北西へ退く' : '← 西へ退く';
  const { position, target } = frame.fit(670, 0.55, 30, 65);
  flyCam(position, target, 1.25);
}
function updateSouthernShot() {
  if (!cameraScene || !play.autoCam || manualCamera || draggingMap || movementKeys.size || fly) return;
  if (cameraScene.shot === 'rout' && activeScene && cameraScene.routAt) {
    const army = SIM.byId[activeScene.info.focus[0]], main = army.flag ?? army;
    const at = cameraScene.routAt;
    if (main.status === 'rout' && Math.hypot(main.x - at.x, main.z - at.z) > 190) {
      frameRout(army, false, cameraScene.event.pursuer);
    }
  } else if (cameraScene.shot === 'sasao' && cameraScene.columnAt) {
    const column = SIM.byId[cameraScene.column], at = cameraScene.columnAt;
    if (column.order.target === 'ishida' && Math.hypot(column.x - at.x, column.z - at.z) > 100) frameSasao(column);
  }
}
// 大谷・宇喜多の戦線が消えた後、出来事の合間は笹尾山へ迫る東軍を少し引いて映し続ける。
let sasaoWatch = false;
function sasaoWatchFrame() {
  const hq = SIM.byId.ishida;
  const camp = new Set(['ishida', 'sakon', 'gamo']);
  const own = u => camp.has(u.id) || camp.has(u.group?.id);
  const attackers = SIM.units.filter(u => u.side === 'E' && !u.hidden && u.status !== 'gone' && !isBroken(u) &&
    (camp.has(u.order.target) || u.contacts.some(own)) && Math.hypot(u.x - hq.x, u.z - hq.z) < 1600);
  if (!attackers.length) return null;
  let cx = 0, cz = 0;
  for (const u of attackers) { cx += u.x / attackers.length; cz += u.z / attackers.length; }
  // 寄せ手の背後やや斜め上から、笹尾山を奥に見る。
  const a = Math.atan2(cz - hq.z, cx - hq.x) + 0.45;
  const frame = fieldFrame(new THREE.Vector3(Math.cos(a), 1.05, Math.sin(a)).normalize());
  // 行軍路の先の点は入れず、いま兵がいる場所だけで画角を決める。
  for (const u of [hq, ...attackers]) {
    frame.add(u.x, u.z, 36);
    for (const g of u.cohorts) if (g.n) frame.add(g.x, g.z);
  }
  return frame.fit(720, 0.5, 50, 60);
}
function updateSasaoWatch(dt) {
  const idle = !activeScene && !talks.length && play.autoCam && !manualCamera && !draggingMap &&
    !movementKeys.size && !trackingRetreat && SIM.fired.has('rule:ishida_flank') && !SIM.result &&
    !isBroken(SIM.byId.ishida);
  if (!idle) { if (activeScene) sasaoWatch = false; return; }
  if (fly) return;
  const shot = sasaoWatchFrame();
  if (!shot) return;
  if (!sasaoWatch) {
    // 出来事の後に残った視点から、ゆっくり笹尾山の包囲へ移る。
    flyCam(shot.position, shot.target, 3.2);
    sasaoWatch = true;
    return;
  }
  // 以後は寄せ手の動きに合わせて、止まらずに少しずつ追う。
  const k = 1 - Math.exp(-dt * 0.35);
  camera.position.lerp(shot.position, k);
  controls.target.lerp(shot.target, k);
}
function updateFrontGuide() {
  const guide = activeScene && !manualCamera && play.autoCam && !fly && state.labels !== 'none' && cameraScene?.guide;
  for (const [key, id] of [['front', 'front-guide'], ['exit', 'exit-guide']]) {
    const point = guide && guide[key], el = $(id);
    el.hidden = !point;
    if (!point) continue;
    tmp.set(point.x, heightAt(point.x, point.z) + 5, point.z).project(camera);
    el.hidden = Math.abs(tmp.x) > 1 || Math.abs(tmp.y) > 1 || Math.abs(tmp.z) > 1;
    el.style.transform = `translate(${(tmp.x+1)*innerWidth/2}px,${(1-tmp.y)*innerHeight/2}px) translate(-50%, 4px)`;
  }
}
function frameOtaniFront() {
  const { otani, kobayakawa } = SIM.byId;
  const advance = new THREE.Vector2(kobayakawa.x - otani.x, kobayakawa.z - otani.z).normalize();
  // 吉継の側面から先手越しに松尾山側を見る。両隊の後列は画角に合わせない。
  const eye = new THREE.Vector3(-0.75 * advance.y - 0.65 * advance.x, 0.51,
    0.75 * advance.x - 0.65 * advance.y).normalize();
  const frame = fieldFrame(eye);
  for (const [unit, opponent] of [[otani, kobayakawa], [kobayakawa, otani]]) {
    const live = unit.cohorts.filter(g => g.n && g.role !== 'nimotsu');
    const engaged = live.filter(g => g.phase === 'contact' && SIM.cohorts[g.contactWith]?.company.unit === opponent);
    const distance = g => Math.hypot(g.x - opponent.x, g.z - opponent.z);
    const front = engaged.length ? engaged : live.sort((a, b) => distance(a) - distance(b)).slice(0, 4);
    for (const g of front.length ? front : [unit]) frame.add(g.x, g.z, 3);
  }
  const { target, position } = frame.fit(170, 0.57, 14);
  flyCam(position, target, 1.8);
}
// 隊の後方にカメラを置き、その隊越しに行き先を見る。視点も注視点もその場所の地形に合わせる。
function lookOverUnit(unit, toward, setback, eyeHeight, lookAhead) {
  const dir = new THREE.Vector2(toward.x - unit.x, toward.z - unit.z).normalize();
  const x = unit.x - dir.x * setback, z = unit.z - dir.y * setback;
  const tx = unit.x + dir.x * lookAhead, tz = unit.z + dir.y * lookAhead;
  flyCam(new THREE.Vector3(x, heightAt(x, z) + eyeHeight, z), new THREE.Vector3(tx, heightAt(tx, tz) + 45, tz));
}
// 二地点を結ぶ戦線を、カードや左右のパネルに隠れない範囲に収める。
function frameBattleLine(from, to, weight = 0.5) {
  const center = new THREE.Vector3(from.x + (to.x - from.x) * weight, 0, from.z + (to.z - from.z) * weight);
  center.y = (heightAt(from.x, from.z) + heightAt(to.x, to.z)) / 2 + 25;
  const eye = new THREE.Vector3(.95, .53, .32).normalize();
  const right = new THREE.Vector3(eye.z, 0, -eye.x).normalize();
  const up = new THREE.Vector3().crossVectors(eye, right);

  const card = cardEl.getBoundingClientRect();
  const left = $('log').getBoundingClientRect().right;
  const rightEdge = $('panel').getBoundingClientRect().left || innerWidth;
  const top = innerWidth > 900 ? card.bottom : 0;
  const bottom = innerWidth > 900 || cardEl.hidden ? $('timeline').getBoundingClientRect().top : card.top;
  const width = Math.max(180, rightEdge - left), height = Math.max(180, bottom - top);
  const span = Math.max(450, Math.hypot(to.x - from.x, to.z - from.z));
  const d = Math.max(span * 1.39 * innerHeight / height, span * 1.32 * innerHeight / width);
  const halfHeight = d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // 顔と台詞が上に入る余白を取る。
  center.addScaledVector(up, (2 * (top + height * .55) / innerHeight - 1) * halfHeight);
  center.addScaledVector(right, (1 - (left + rightEdge) / innerWidth) * halfHeight * camera.aspect);
  flyCam(center.clone().addScaledVector(eye, d), center, 1.4);
}
// 山上の本陣から麓の隊までを収め、両端に名札の幅を空ける。
function focusMountain(ids) {
  const frame = fieldFrame(battleEye);
  for (const id of ids) frame.addUnit(SIM.byId[id]);
  const { target, position } = frame.fit(1500, 0.58, 35, 90);
  flyCam(position, target, 1.8);
}
const shimazuCouncilEye = new THREE.Vector3(0.48, 0.42, 0.85).normalize();
function frameShimazuCouncil() {
  const { shimazu, toyohisa } = SIM.byId;
  const frame = fieldFrame(shimazuCouncilEye);
  frame.addUnit(shimazu);
  frame.addUnit(toyohisa);
  const { position, target } = frame.fit(450, 0.60, 45, 72);
  flyCam(position, target, 1.25);
}

function focusEvent(info, e) {
  if (movementKeys.size || draggingMap || followingRetreat()) return;
  if (info.shot === 'signal') {
    const hq = SIM.byId.ishida;
    const flag = VIS.find(v => v.id === hq.id && v.label);
    const frame = fieldFrame(battleEye);
    frame.add(...marchPosition(hq.march, ...flag.anchorL, 1), 32);
    frame.add(...signalSite, 35);
    const { target, position } = frame.fit(260, 0.63, 14);
    flyCam(position, target, 0.65);
  } else if (info.shot === 'nangu') {
    focusMountain(info.focus);
  } else if (e.id === 'shimazu_alone') {
    focusUnits(['ishida', 'shimazu', 'ieyasu'], 1500, 0.52, 1.8, false, retreatEye);
  } else if (e.id === 'yoshitsugu' && e.place) {
    frameSouthernFront(e.place);
  } else if (info.shot === 'sasao') {
    frameSasao(advancingOnSasao(e.column));
  } else if (e.place) {
    focusGround(e.place.x, e.place.z, 380, 0.62, 1.6);
  } else if (info.shot === 'fence') {
    frameBattleLine(SIM.byId.ishida, SIM.byId.kuroda, .62);
  } else if (info.shot === 'shimazu-camp') {
    frameRout(SIM.byId.konishi, true, e.pursuer);
  } else if (info.shot === 'rout' || info.shot === 'front') {
    frameRout(SIM.byId[info.focus[0]], false, e.pursuer);
  } else if (info.shot === 'order') {
    // 家康の陣越しに松尾山を見る。秀秋が応じたところで山上へ切り返す。
    lookOverUnit(SIM.byId.ieyasu, SIM.byId.kobayakawa, 370, 110, 460);
  } else if (info.shot === 'descent') {
    // 斜面を斜め後方から見渡し、隊が山を出て大谷陣へ近づく間はこの場所に据える。
    const { kobayakawa, otani } = SIM.byId;
    const ranks = Cohorts.center(kobayakawa) ?? kobayakawa;
    const back = new THREE.Vector2(ranks.x - otani.x, ranks.z - otani.z).normalize();
    const flank = Math.min(210, 140 * camera.aspect);
    const x = ranks.x + 470 * back.x + flank * back.y, z = ranks.z + 470 * back.y - flank * back.x;
    const position = new THREE.Vector3(x, Math.max(heightAt(x, z) + 65, heightAt(ranks.x, ranks.z) + 205), z);
    const toward = u => new THREE.Vector3(u.x, heightAt(u.x, u.z) + 20, u.z).sub(position).normalize();
    const sight = toward(ranks).lerp(toward(otani), 0.45).normalize();
    const target = position.clone().addScaledVector(sight, 600);
    flyCam(position, target, 2.8);
  } else if (info.cam && PRESETS[info.cam]) PRESETS[info.cam]();
  else if (e.id === 'otani_push') frameOtaniFront();
  else if (info.focus) focusUnits(info.focus);
}

function updateDescentShot() {
  if (!play.autoCam || manualCamera || draggingMap || movementKeys.size) return;
  if (cameraScene?.shot === 'order') {
    const talk = talks[0];
    const reply = talk?.items.find(it => it.unit === 'kobayakawa');
    const duration = 3.4;
    if (!reply || talk.event !== cameraScene.event || performance.now() < talk.start + reply.t0 - duration * 1000) return;
    cameraScene.shot = 'ridge';
    const { kobayakawa, ieyasu } = SIM.byId;
    const ranks = Cohorts.center(kobayakawa) ?? kobayakawa;
    const dir = new THREE.Vector2(ieyasu.x - ranks.x, ieyasu.z - ranks.z).normalize();
    const x = ranks.x - dir.x * 215, z = ranks.z - dir.y * 215, ground = heightAt(ranks.x, ranks.z);
    const position = new THREE.Vector3(x, Math.max(heightAt(x, z) + 32, ground + 48), z);
    const target = new THREE.Vector3(ranks.x + dir.x * 240, ground - 2, ranks.z + dir.y * 240);
    // 向かい合う二陣の間を横から回る。中点でも注視点を追い越さず、返答で山上に着く。
    const dx = x - camera.position.x, dz = z - camera.position.z;
    const bend = new THREE.Vector3(dz * 0.24, Math.hypot(dx, dz) * 0.09, -dx * 0.24);
    flyCam(position, target, duration, { bend, subject: new THREE.Vector3(ranks.x, ground + 20, ranks.z) });
  } else if (cameraScene?.shot === 'descent' && SIM.fired.has('rule:otani_meet')) {
    cameraScene.shot = 'clash';
    frameOtaniFront();
  }
}

// 退き口も合戦中と同じ向き（東南東から）で追う。視点の向きが急に変わると、どちらへ逃げているのか分からなくなるため。
// 義弘の列と追手の先頭を同じ画面に追い続ける。
const retreatEye = battleEye;
let trackingRetreat = false;
function updateRetreatGuide() {
  const route = SIM.flags.route, tag = $('retreat-road');
  const visible = followingRetreat() && !manualCamera && !SIM.fired.has('shimazu_escape');
  // 「伊勢街道へ」の札は曲がり角を示すので、追撃が始まって角を過ぎたら消す
  const showTag = visible && !SIM.fired.has('pursuit');
  tag.hidden = !showTag;
  if (showTag) {
    const [x,z] = route[3];
    tmp.set(x, heightAt(x,z) + 5, z).project(camera);
    tag.hidden = Math.abs(tmp.x) > 1 || Math.abs(tmp.y) > 1 || Math.abs(tmp.z) > 1;
    tag.style.transform = `translate(${(tmp.x+1)*innerWidth/2}px,${(1-tmp.y)*innerHeight/2}px) translate(-50%, -100%)`;
  }
}
// 両軍が遠いときも全景を切らず、発話中の兵を別の視点から映す。
const detailView = document.createElement('figure');
detailView.id = 'retreat-detail';
detailView.hidden = true;
detailView.innerHTML = '<canvas width="400" height="220" aria-hidden="true"></canvas><figcaption></figcaption>';
document.body.appendChild(detailView);
const detailCanvas = detailView.querySelector('canvas'), detailCtx = detailCanvas.getContext('2d');
const detailCamera = new THREE.PerspectiveCamera(32, detailCanvas.width / detailCanvas.height, 2, 60000);
let detailEvent = null, detailTick = -1, detailRefresh = 0, detailTop = 0;
function updateRetreatDetail(talk, unit, a) {
  detailTop = 0;
  const now = performance.now();
  if (!unit || now < talk.start + talk.items[0].t0 || now >= talk.fadeAt) {
    detailView.hidden = true;
    detailEvent = null;
    return;
  }
  // 左の履歴の下を使い、全景の中央と字幕に窓を重ねない。
  const log = logEl.getBoundingClientRect();
  const widthCSS = log.width || Math.min(200, $('panel').getBoundingClientRect().left - 16);
  const top = (log.width ? log.bottom : $('title').getBoundingClientRect().bottom) + 8;
  const bottom = top + widthCSS * detailCanvas.height / detailCanvas.width;
  const limit = !log.width && !cardEl.hidden ? cardEl.getBoundingClientRect().top : $('timeline').getBoundingClientRect().top;
  if (widthCSS < 90 || bottom + (log.width ? 8 : 145) > limit) {
    detailView.hidden = true;
    return;
  }
  if (!log.width) detailTop = bottom + 8;
  detailView.style.left = (log.width ? log.left : 8) + 'px';
  detailView.style.top = top + 'px';
  detailView.style.width = widthCSS + 'px';
  detailView.hidden = false;
  if (detailEvent === talk.event && (detailTick === SIM.t || now < detailRefresh)) return;
  detailEvent = talk.event;
  detailTick = SIM.t;
  detailRefresh = now + 220;
  let group = SIM.cohorts[talk.event.speakerGroup];
  if (!group?.n) {
    const center = Cohorts.center(unit, a) ?? unit;
    let best = Infinity;
    for (const g of unit.cohorts) {
      const d = (g.x-center.x)**2 + (g.z-center.z)**2;
      if (g.n && d < best) { group = g; best = d; }
    }
  }
  const x = group ? THREE.MathUtils.lerp(group.px, group.x, a) : unit.x;
  const z = group ? THREE.MathUtils.lerp(group.pz, group.z, a) : unit.z;
  detailView.lastElementChild.textContent = unit.name;
  const target = tmp.set(x, heightAt(x,z) + 2, z);
  detailCamera.position.copy(target).addScaledVector(retreatEye, 76);
  detailCamera.lookAt(target);
  // 同じ描画資源を再利用し、停止中は一枚を保持する。
  const ratio = renderer.getPixelRatio(), width = detailCanvas.width, height = detailCanvas.height;
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, width/ratio, height/ratio);
  renderer.setViewport(0, 0, width/ratio, height/ratio);
  renderer.render(scene, detailCamera);
  detailCtx.drawImage(renderer.domElement, 0, renderer.domElement.height-height, width, height, 0, 0, width, height);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.setScissorTest(false);
}
// 発生地点の騎馬を一騎だけ近景用に描く。通常の兵と同じ形・鎧色を使い、馬と騎手は別々に動かす。
let impactActor;
function clearImpactEye(px, pz, yaw, scale) {
  // 一度だけ、落馬する馬と騎手の上・下に向けて手前の樹冠を避ける。
  const along = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const near = treeObstacles.filter(t => Math.abs(t.x - px) < 45 && Math.abs(t.z - pz) < 45);
  const height = heightAt(px, pz) + 1.2 * scale;
  // 馬の進行方向が画面左になる側だけで、前景の木を避ける。
  const choices = [[1,.24,.85],[1,-.40,.9],[.84,.65,1.2],[.84,-.65,1.2],
    [.65,.68,1.45],[.65,-.68,1.45],[.56,.28,1.75],[.55,-.24,2.15]];
  const eyes = choices.map(([x,z,y]) => side.clone().multiplyScalar(x).addScaledVector(along,z).setY(y).normalize());
  function blocked(eye) {
    const q = eye.x * eye.x + eye.z * eye.z;
    return near.some(t => {
      const dx = t.x - px, dz = t.z - pz;
      const d = (dx * eye.x + dz * eye.z) / q;
      const y = height + eye.y * d;
      const r = t.r + 2.3 + 0.035 * d;
      return d > -2 && d < 29 * scale && y + 3.1 >= t.base && y - 3.1 <= t.top &&
        (dx - eye.x * d)**2 + (dz - eye.z * d)**2 < r * r;
    });
  }
  return eyes.find(eye => !blocked(eye)) ?? eyes.at(-1);
}
function showImpact(event, age) {
  if (!impactActor) {
    const parts = horseman(true), root = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const horse = new THREE.Mesh(parts.horse,material), rider = new THREE.Mesh(parts.rider,material);
    rider.geometry.translate(0,-1.7,0);
    root.name = '追手の落馬';
    root.add(horse,rider);
    scene.add(root);
    impactActor = { root,horse,rider };
  }
  const { root,horse,rider } = impactActor, { x,z,yaw } = event.impact;
  const hitHorse = event.id === 'honda_fall';
  if (impactActor.event !== event) {
    impactActor.event = event;
    impactActor.eye = null;
    const color = C(SIM.byId[hitHorse ? 'honda' : 'ii'].def.armor ?? '#653329');
    const { armor, color:colors } = rider.geometry.attributes;
    for (let i=0;i<armor.count;i++) if (armor.getX(i)) colors.setXYZ(i,color.r,color.g,color.b);
    colors.needsUpdate=true;
  }
  root.visible = true;
  root.rotation.y = yaw;
  const scale = Math.max(1.4,state.scale);
  root.scale.setScalar(scale);
  const strike = THREE.MathUtils.smoothstep(age,0.65,1.12);
  const fall = THREE.MathUtils.smoothstep(age,0.98,2.05);
  // 組の中心では味方の馬像に埋もれる。隊列の前縁に出た一騎を横から捉える。
  const step = 9 + Math.min(age,0.85)*2.4;
  const px=x+Math.sin(yaw)*step+Math.cos(yaw)*5, pz=z+Math.cos(yaw)*step-Math.sin(yaw)*5;
  root.position.set(px,heightAt(px,pz),pz);
  SHARED.shotSubject.value.set(px,pz,2.8*scale);
  horse.rotation.z = hitHorse ? 1.18*fall : -0.12*Math.sin(strike*Math.PI);
  horse.rotation.x = -0.22*Math.sin(strike*Math.PI) + (hitHorse ? 0.38*fall : 0);
  horse.scale.y = hitHorse ? 1-0.32*fall : 1;
  horse.position.y = hitHorse ? 0.24*fall : 0;
  // 忠勝は馬の前へ投げ出され、直政は鞍の手前側へ崩れる。馬体の陰で動作を隠さない。
  rider.position.set(1.5*fall,1.7-1.35*fall+0.55*Math.sin(fall*Math.PI),(hitHorse?2.3:-1.3)*fall);
  rider.rotation.set(hitHorse ? 1.28*fall : -0.4*strike,0,hitHorse ? -0.55*fall : -1.42*fall);
  const eye = hitHorse
    ? new THREE.Vector3(Math.cos(yaw)+0.24*Math.sin(yaw),0.55,-Math.sin(yaw)+0.24*Math.cos(yaw)).normalize()
    : (impactActor.eye ??= clearImpactEye(px, pz, yaw, scale));
  const frame = fieldFrame(eye);
  frame.add(px,pz,scale*1.3);
  const landing = root.localToWorld(rider.position.clone());
  frame.add(landing.x,landing.z,0.6*scale);
  const {target,position}=frame.fit(13*scale,0.52,1.7*scale);
  controls.target.copy(target); camera.position.copy(position);
}
function updateRetreatCamera(dt, a) {
  if (impactActor) { impactActor.root.visible = false; SHARED.shotSubject.value.z = 0; }
  if (!followingRetreat() || manualCamera) { trackingRetreat = false; detailView.hidden = true; detailTop = 0; return; }
  const cue = cameraScene?.event;
  if (activeScene?.retreatLead > 0 && (cue.impact || cue.rearGroup != null)) {
    detailView.hidden = true; detailTop = 0; fly = null; trackingRetreat = true;
    if (cue.impact) showImpact(cue, 3 - activeScene.retreatLead);
    else {
      // 最後尾と追手の先頭の間を横から見通す。義弘の遠い旗でこの距離を縮尺から消さない。
      const rear = SIM.cohorts[cue.rearGroup], lead = SIM.cohorts[cue.leadGroup];
      const dx = cue.main.x-cue.lead.x, dz = cue.main.z-cue.lead.z, len = Math.hypot(dx,dz) || 1;
      const eye = new THREE.Vector3(dz/len,0.85,-dx/len).normalize();
      const frame = fieldFrame(eye);
      for (const [g,start] of [[rear,cue.rear],[lead,cue.lead]]) {
        const live = g.n && g.company.unit.status !== 'gone';
        frame.add(live ? THREE.MathUtils.lerp(g.px,g.x,a) : start.x,live ? THREE.MathUtils.lerp(g.pz,g.z,a) : start.z,3);
      }
      cameraScene.guide = {front:lead,exit:rear};
      $('front-guide').textContent = SIM.byId[cue.pursuer].name + 'の先手';
      $('exit-guide').textContent = '豊久隊の最後尾';
      frame.add(cue.rear.x+dx/len*28,cue.rear.z+dz/len*28);
      const {target,position} = frame.fit(115,0.55,14);
      controls.target.copy(target); camera.position.copy(position);
    }
    return;
  }
  if (cue?.rearGroup != null) cameraScene.guide = null;
  const main = SIM.byId.shimazu;
  const route = SIM.flags.route, toyohisa = SIM.byId.toyohisa;
  const front = !SIM.flags.rearStand && !isBroken(toyohisa) ? toyohisa : main;
  const escaped = SIM.fired.has('shimazu_escape');
  // 家康陣と追撃は同じ戦況刻で起きることがある。再生中のカードを優先して中景を飛ばさない。
  const passingCamp = cue?.id === 'breakout_ieyasu' ||
    (SIM.fired.has('breakout_ieyasu') && !SIM.fired.has('pursuit'));
  const pursuing = !passingCamp && SIM.fired.has('pursuit');
  const departure = !pursuing && !passingCamp;
  const pursuitOpening = pursuing && !escaped && (main.order.i ?? 0) < 3;
  const chasing = SIM.flags.chasing;
  const ids = escaped ? SIM.flags.lastChasers : chasing ? Object.keys(chasing).filter(id => chasing[id]) : ['ii', 'tadayoshi', 'honda'];
  const pursuers = (ids ?? []).map(id => SIM.byId[id]).filter(u => !isBroken(u));
  const distance = u => Math.hypot(u.x - main.x, u.z - main.z);
  const lead = pursuers.reduce((nearest, u) => !nearest || distance(u) < distance(nearest) ? u : nearest, null);
  const talk = talks[0], event = talk?.event, guard = SIM.byId[event?.speakerUnit];
  const close = guard || ['ii_wound', 'honda_fall', 'toyohisa_stand', 'toyohisa_die', 'shimazu_escape'].includes(event?.id);
  updateRetreatDetail(talk, close && (guard || SIM.byId[talk.items[0].unit]), a);
  const frame = fieldFrame(departure ? shimazuCouncilEye : retreatEye), units = new Set();
  // 寄りでも先頭の兵と最寄りの追手を残す。全景では両軍の列の長さまで収める。
  function addLeadingGroup(unit, x, z) {
    let nearest, best = Infinity;
    for (const g of unit.cohorts) {
      const d = (g.x-x)**2 + (g.z-z)**2;
      if (g.n && d < best) { nearest = g; best = d; }
    }
    if (nearest) frame.add(THREE.MathUtils.lerp(nearest.px, nearest.x, a), THREE.MathUtils.lerp(nearest.pz, nearest.z, a));
    const { anchorL } = VIS.find(v => v.unitId === unit.id);
    const [flagX, flagZ] = marchPosition(unit.march, ...anchorL, a);
    frame.add(flagX, flagZ, 40);
  }
  const nextPoint = route[Math.min(front.order.i ?? 0, route.length-1)];
  addLeadingGroup(front, ...nextPoint);
  if (pursuing && lead) addLeadingGroup(lead, main.x, main.z);
  if (!close) {
    units.add(front);
    if (pursuing && lead) units.add(lead);
    if (SIM.flags.rearStand && !isBroken(toyohisa)) units.add(toyohisa);
  }
  units.add(main);
  for (const it of talk?.items ?? []) {
    const unit = SIM.byId[it.unit];
    if (unit) units.add(unit);
  }
  if (departure) {
    // 豊久の返答からつなぎ、出発の瞬間は二人の旗と先頭だけを追う。
    addLeadingGroup(main, ...nextPoint);
    if (front !== toyohisa) addLeadingGroup(toyohisa, ...nextPoint);
  } else if (passingCamp) {
    // 家康の陣と島津の列の位置関係を見せる。出発地点や遠い追手は画角に入れない。
    units.delete(SIM.byId.ieyasu);
    addLeadingGroup(SIM.byId.ieyasu.flag ?? SIM.byId.ieyasu, main.x, main.z);
    units.add(toyohisa);
  } else if (!close) {
    // 進行方向の道を見せる。遠い次の経由点で隊が豆粒にならないようにする。
    let x = main.x, z = main.z, remaining = escaped ? 0 : 240;
    for (let i = main.order.i ?? route.length; i < route.length && remaining > 0; i++) {
      const [tx, tz] = route[i], length = Math.hypot(tx - x, tz - z);
      const k = Math.min(1, remaining / (length || 1));
      x += (tx - x) * k; z += (tz - z) * k;
      frame.add(x, z);
      remaining -= length;
    }
    if (escaped) frame.add(...route[route.length - 2]);
  }
  if (!departure) for (const unit of units) frame.addUnit(unit, a);
  const shotDistance = close ? 300 : departure ? 360 : passingCamp ? 760 : pursuitOpening ? 1280 : 720;
  const { target, position } = frame.fit(shotDistance,
    departure ? 0.57 : 0.54, close || departure ? 45 : passingCamp ? 65 : 110, 60);
  // 返答の寄り→家康陣→追撃の全景を同じ動きでつなぎ、手動視点は上書きしない。
  const blend = trackingRetreat || (departure && cue?.id === 'breakout')
    ? -Math.expm1(-dt * (close ? 4.5 : 2.5)) : 1;
  controls.target.lerp(target, blend);
  camera.position.lerp(position, blend);
  trackingRetreat = true;
  fly = null;
}

// ───────────────── 時刻による霧と光 ─────────────────
const FOG = { clear: 0.00005, haze: 0.00014, mist: 0.00024 };
function updateEnvironment(t) {
  let dens;
  if (play.weather !== 'auto') dens = FOG[play.weather];
  else {
    const h = t / 3600;
    dens = h < 7.93 ? FOG.mist : h < 9 ? FOG.mist + (FOG.haze - FOG.mist) * (h - 7.93) / 1.07 : FOG.haze;
  }
  scene.fog.density = dens;
  const h = t / 3600;
  const az = THREE.MathUtils.degToRad(95 + (h - 7) / 10 * 160);
  const el = THREE.MathUtils.degToRad(Math.max(3, 42 - Math.abs(h - 11.8) * 7.5));
  sun.position.set(Math.sin(az) * Math.cos(el) * 8000, Math.sin(el) * 8000, -Math.cos(az) * Math.cos(el) * 8000);
  const eve = THREE.MathUtils.clamp((h - 15) / 2, 0, 1);
  sun.color.setRGB(1, 0.95 - eve * 0.2, 0.86 - eve * 0.35);
  sun.intensity = 2.4 - eve * 0.9;
}

// ───────────────── UI ─────────────────
const $ = (id) => document.getElementById(id);
function bindUI() {
  $('scale').oninput = (e) => { $('scaleV').textContent = (+e.target.value).toFixed(1) + '倍'; };
  $('scale').onchange = (e) => { state.scale = +e.target.value; buildArmies(); spawnCorpses(); };
  $('fog').onchange = (e) => { play.weather = e.target.value; };
  $('labelsSel').value = state.labels;
  $('labelsSel').onchange = (e) => { state.labels = e.target.value; };
  $('autoCam').onchange = (e) => { play.autoCam = e.target.checked; manualCamera = false; if (!play.autoCam) fly = null; };
  document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { takeCameraControl(); PRESETS[b.dataset.view](); }));
  $('playBtn').onclick = togglePlay;
  $('startBtn').onclick = () => { $('start').hidden = true; setPlaying(true); };
  $('zukanBtn').onclick = $('zukanStart').onclick = () => zukan.open();
  $('speed').onchange = (e) => { for (const opt of e.target.options) opt.removeAttribute('label'); play.speed = +e.target.value; };
  $('seek').oninput = (e) => { $('clock').textContent = hhmm(+e.target.value); };
  $('seek').onchange = (e) => { seek(+e.target.value); };
  $('seek').min = T_START; $('seek').max = T_END;
  let cleared = false;
  try { cleared = localStorage.getItem(clearKey) === '1'; } catch { /* 保存できない場合は今回のクリアのみ有効。 */ }
  if (cleared) showVariants();
  $('variantToggle').addEventListener('toggle', () => { if ($('variantToggle').open) showVariants(); });
  addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); togglePlay(); } });
}
const clearKey = 'sekigahara.battleCleared';
function showVariants() {
  const box = $('ifs');
  if (box.firstElementChild) return;
  for (const o of OPTIONS) {
    const l = document.createElement('label');
    // 通説／異説（史料の読み方の違い）／もしも（起きたことを変える）を分けて並べる
    const grp = (name, cs) => cs.length ? `<optgroup label="${name}">${cs.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</optgroup>` : '';
    const [hist, ...rest] = o.choices;
    l.innerHTML = `${o.label}<select data-opt="${o.id}">${grp('通説', [hist])}${grp('異説（史料の読み方の違い）', rest.filter((c) => c[2] === 'alt'))}${grp('もしも（起きたことを変える）', rest.filter((c) => c[2] !== 'alt'))}</select>`;
    box.appendChild(l);
  }
  $('ifRun').onclick = () => {
    box.querySelectorAll('select').forEach((s) => { play.opts[s.dataset.opt] = s.value; });
    $('summary').hidden = true;
    seek(T_START); buildMarkers(); setPlaying(true);
  };
}
// 武将図鑑：開くと再生を止める。「戦場でこの隊を見る」で解説パネルを開いてカメラを寄せる
const zukan = initZukan({
  units: UNITS,
  onOpen: () => { if (play.playing) togglePlay(); },
  onLocate: (id) => { const V = VIS.find((v) => v.id === id && v.label); if (V) { select(V); takeCameraControl(); focusUnits([id], 420); } },
});
function syncPlayButton() {
  $('playBtn').textContent = play.playing ? '❚❚' : '▶';
}
function setPlaying(v) { play.playing = v; syncPlayButton(); $('start').hidden = true; }
function togglePlay() { setPlaying(!play.playing); }
// 先に最後まで計算して、年表に主な出来事の印をつける
let markerJob = 0;
let forecast;
// 通常速度で次の出来事に間に合わないときだけ、まだ表示していない時間を一度だけ詰める。
function trimSceneReading(scene, talk, now, shortage) {
  if (scene.trimmed || shortage <= 0 || !Number.isFinite(scene.readyAt) || now >= scene.readyAt ||
      scene.info.cine || scene.info.lineTrimMs) return;
  scene.trimmed = true;
  let cut = Math.min(shortage, (scene.readyAt - now) * 0.18);
  if (talk) {
    const at = now - talk.start, last = talk.items.at(-1);
    const tail = Math.max(0, talk.fadeAt - talk.start - Math.max(at, last.t1));
    const tailCut = Math.min(shortage, tail * 0.7);
    const unread = Math.max(0, last.t1 - at);
    const lineCut = Math.min(shortage - tailCut, unread * 0.18);
    const fraction = unread > 0 ? lineCut / unread : 0;
    for (const item of talk.items) {
      item.t0 -= Math.max(0, item.t0 - at) * fraction;
      item.t1 -= Math.max(0, item.t1 - at) * fraction;
    }
    cut = tailCut + lineCut;
    talk.fadeAt -= cut;
    talk.end -= cut;
  }
  scene.readyAt -= cut;
  scene.paceUntil -= cut;
}
// 家康の台詞が始まれば、同じ刻に並んだ追撃の札を待つ間も兵を動かす。
function campReplyReleasesClock(now = performance.now()) {
  const talk = talks[0], reply = talk?.items[1];
  return activeScene?.info === EVENTS.breakout_ieyasu && talk?.event.id === 'breakout_ieyasu' &&
    !!reply && now >= talk.start + reply.t0 &&
    pendingCards.every(({ e }) => e.id === 'pursuit' && e.t === activeScene.eventTime);
}
function sceneClockTarget(elapsed, advance) {
  const from = play.gameT, requested = from + advance;
  // 高速再生で年表のバックグラウンド計算を追い越しても、次の描画分は先に確認する。
  // 会話中はさらに合戦2分を見通し、次の出来事に近づいてからも配分する時間を残す。
  const horizon = requested + (activeScene ? 120 : 0);
  if (forecast.through < horizon) forecast.advanceTo(horizon);
  if (!activeScene) return requested;
  const talk = talks[0];
  if (talk && !talk.items[0].shown && (activeScene.info.shot === 'descent' ||
      ['nukegake','fukushima_first','kobaya_west'].includes(talk.event.id))) return Math.min(requested, SIM.t);
  // 同時刻の札（冒頭の二枚など）は同じ戦況で順に読む。
  if (pendingCards.length && !campReplyReleasesClock()) return Math.min(requested, SIM.t);
  const next = forecast.log.find(e => {
    if (e.t <= activeScene.eventTime) return false;
    const info = evInfo(e);
    return info && !info.brief;
  });
  if (!next) return Math.min(requested, Math.max(SIM.t, forecast.through));
  // 台詞の途中で次の命令の直前に着き、そのまま止まるのを防ぐ。
  // 残りの合戦時間を、最後の台詞の余韻・カメラ移動まで含めた上映時間に配る。
  const limit = Math.max(SIM.t, next.t - SIM_DT);
  const now = performance.now();
  const closing = play.autoCam && !manualCamera ? activeScene.closingShot : 0;
  // 見せ場の冒頭や下山の号令に合わせた減速だけで収まる間は、台詞を詰めない。
  const timeAtSpeed = advance > 0 ? (limit - from) * elapsed / advance : Infinity;
  trimSceneReading(activeScene, talk, now, activeScene.paceUntil - now + (closing - timeAtSpeed) * 1000);
  let remaining = Math.max(0, (activeScene.paceUntil - now) / 1000);
  if (fly && fly === activeScene.closingFlight) {
    remaining = fly.dur * (1 - fly.k);
  } else {
    remaining += closing;
  }
  const share = elapsed > 0 ? elapsed / (remaining + elapsed) : 0;
  return Math.min(requested, from + (limit - from) * share);
}
function buildMarkers(seed) {
  const job = ++markerJob;
  const box = $('marks'); box.replaceChildren();
  $('seek').max = T_END;
  const S2 = prepare(createSim(scenarioUnits(UNITS,play.opts), ll2xz, PARAMS, HALF));
  if (seed) {
    S2.footwork = Footsteps.field(S2.cohorts);
    ReplayPoints.unpack(seed, S2, hex => hex);
  }
  forecast = { log: S2.log, through: S2.t, advanceTo };
  S2.retarget = retarget;
  const br = makeBrain(play.opts);
  // 日没近くに決着する分岐は、戦後の解説が終わるまで進める。
  const lastTime = T_END + 7200;
  function advanceTo(target, deadline = Infinity) {
    const until = Math.min(lastTime, target);
    while (!S2.over && S2.t < until && performance.now() < deadline) stepSim(S2, br);
    forecast.through = S2.over || S2.t >= lastTime ? Infinity : S2.t;
  }
  function advance() {
    if (job !== markerJob) return;
    advanceTo(lastTime, performance.now() + 6);
    if (forecast.through < Infinity) { setTimeout(advance, 12); return; }
    renderMarkers(box, S2);
  }
  setTimeout(advance, 0);
}
function renderMarkers(box, S2) {
  const end = Math.max(T_END, S2.t);
  $('seek').max = end;
  for (const e of S2.log) {
    let info = EVENTS[e.id];
    if (e.id.startsWith('rout:') && !ROUT_EVENTS[e.unit] && !['shimazu', 'toyohisa'].includes(e.unit)) info = { title: S2.byId[e.unit].name + '隊、崩れる', tag: '戦況', slow: true };
    if (!info || !info.slow) continue;
    const m = document.createElement('i');
    m.style.left = ((e.t - T_START) / (end - T_START) * 100) + '%';
    m.title = `${hhmm(e.t)} ${info.title}`;
    m.className = 'tag-' + info.tag;
    m.onclick = async () => { if (await seek(Math.max(T_START, e.t - 40))) setPlaying(true); };
    box.appendChild(m);
  }
}

// ───────────────── ループ ─────────────────
const clock = new THREE.Clock();
let frames = 0, fpsT = 0;
function loop() {
  const elapsed = Math.min(1, clock.getDelta());
  const dt = Math.min(0.1, elapsed);
  SHARED.uTime.value += dt;
  const running = play.playing && !play.seeking && !SIM.over;
  let renderRate=0;
  if (running) {
    const highlightTime = Math.min(elapsed, highlightLeft);
    highlightLeft -= highlightTime;
    const retreatTime = Math.min(elapsed, activeScene?.retreatLead ?? 0);
    if (activeScene) activeScene.retreatLead -= retreatTime;
    const standard = play.speed === STANDARD_SPEED;
    const slow = standard && highlightTime > 0;
    const retreatSlow = standard && retreatTime > 0;
    const descentCall = activeScene?.info.shot === 'descent' && talks[0]?.items[1] && !talks[0].items[1].shown;
    const advance = descentCall ? Math.min(play.speed, 12) * elapsed :
      play.speed * (elapsed - (retreatSlow ? retreatTime * 11 / 12 : slow ? highlightTime * 0.25 : 0));
    const previous = play.gameT;
    let target = sceneClockTarget(elapsed, advance);
    renderRate = elapsed > 0 ? (target - previous) / elapsed : 0;
    const option = $('speed').selectedOptions[0];
    if (target < previous + advance && activeScene) option.label = '解説中・場面に合わせて進行';
    else if (descentCall && play.speed > 12) option.label = '松尾山の下山（1秒＝12秒）';
    else if (retreatSlow) option.label = '退き口（1秒＝5秒）';
    else if (slow) option.label = '見せ場（1秒＝45秒）';
    else if (option.hasAttribute('label')) option.removeAttribute('label');
    let guard = 0;
    while (SIM.t < target && !SIM.over && guard++ < 400) {
      const scene = activeScene;
      simStep();
      // 早送りで一描画が複数刻みを含んでも、新しい札の最初の画は発生時刻で描く。
      if (activeScene !== scene || (pendingCards.length && !campReplyReleasesClock())) target = Math.min(target, SIM.t);
    }
    play.gameT = target;
    if (renderRate > 0) SHARED.uAnim.value += (target - previous) / renderRate;
    if (target === previous && activeScene) option.label = '解説中・次の出来事の直前';
    if (SIM.over) { play.gameT = SIM.t; setPlaying(false); }
  }
  // 部隊の描画を更新（シム2秒刻みの間を補間）
  const a = THREE.MathUtils.clamp(1 - (SIM.t - play.gameT) / SIM_DT, 0, 1);
  updateCohortMap(a,renderRate);
  for (const V of VIS) {
    const u = SIM.byId[V.unitId], U = V.mats.uni;
    const m = u.march;
    U.uExtent.value.set(m.width, m.depth);
    for (let i = 0; i < m.points.length; i++) {
      const p = m.points[i];
      U.uMarch.value[i].set(p.px + (p.x - p.px) * a, p.pz + (p.z - p.pz) * a,
        p.pvx + (p.vx - p.pvx) * a, p.pvz + (p.vz - p.pvz) * a);
    }
    for (let i = 0; i < 3; i++) U.uLook.value.setComponent(i, m.prevLook[i] + (m.look[i] - m.prevLook[i]) * a);
    V.vis += ((u.status === 'gone' && !departing(u) ? 0 : 1) - V.vis) * Math.min(1, dt * 0.7);
    U.uVis.value = V.vis;
    const rout = u.routView;
    if (rout) U.uRout.value.set(rout.vx, rout.vz, Math.min(8, SHARED.uAnim.value - rout.start));
    else U.uRout.value.set(0, 0, 0);
  }
  if (smoke.dirty) { smoke.g.attributes.position.needsUpdate = true; smoke.g.attributes.aBirth.needsUpdate = true; smoke.g.attributes.aBig.needsUpdate = true; smoke.dirty = false; }
  smoke.m.uniforms.uNow.value = play.gameT;
  smoke.m.uniforms.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  updateEnvironment(play.gameT);
  moveCamera(dt);
  updateDescentShot();
  updateSouthernShot();
  updateSasaoWatch(dt);
  updateRetreatCamera(dt, a);
  if (fly) {
    fly.k = Math.min(1, fly.k + dt / fly.dur);
    const e = fly.k < 0.5 ? 2 * fly.k * fly.k : 1 - Math.pow(-2 * fly.k + 2, 2) / 2;
    camera.position.lerpVectors(fly.p0, fly.p1, e);
    if (fly.arc) {
      camera.position.addScaledVector(fly.arc.bend, 4 * e * (1 - e));
      // 移動中は松尾山を見据え、稜線を回ってから平地の家康へ視線を送る。
      controls.target.lerpVectors(fly.t0, fly.arc.subject, THREE.MathUtils.smoothstep(e, 0, 0.45))
        .lerp(fly.t1, THREE.MathUtils.smoothstep(e, 0.64, 1));
    } else controls.target.lerpVectors(fly.t0, fly.t1, e);
    if (fly.k >= 1) fly = null;
  }
  controls.update();
  const gh = heightAt(camera.position.x, camera.position.z) + 6;
  if (camera.position.y < gh) camera.position.y = gh;
  scene.userData.sky.position.copy(camera.position);
  if (updateStubble) updateStubble(camera.position.x, camera.position.y, camera.position.z);
  updateRetreatGuide();
  renderer.render(scene, camera);
  updateLabels(a);
  updateFrontGuide();
  updateTalk(a);
  $('clock').textContent = `${hhmm(play.gameT)}`;
  $('koku').textContent = play.seeking ? '指定時刻へ移動中' : koku(play.gameT);
  if (!play.seeking && !$('seek').matches(':active')) $('seek').value = play.gameT;
  frames++; fpsT += dt;
  if (fpsT > 0.5) { updateArmyInfo(); $('fps').textContent = Math.round(frames / fpsT) + ' fps'; frames = 0; fpsT = 0; }
  requestAnimationFrame(loop);
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ───────────────── 起動 ─────────────────
bindUI();
const queryOptions = new URLSearchParams(location.search).get('if');
if (queryOptions) {
  showVariants();
  $('variantToggle').open = true;
  const requested = new URLSearchParams(queryOptions.replaceAll(',', '&'));
  for (const select of $('ifs').querySelectorAll('select')) {
    const id = select.dataset.opt, value = requested.get(id);
    if (Array.from(select.options).some(option => option.value === value)) {
      select.value = value;
      play.opts[id] = value;
    }
  }
}
buildVillages();
newSim();
buildArmies();
buildMarkers();
{
  const [x, z] = ll2xz(136.4990, 35.3560), [lx, lz] = ll2xz(136.4630, 35.3640);
  camera.position.set(x, heightAt(x, z) + 2100, z);
  controls.target.set(lx, heightAt(lx, lz), lz);
  controls.update();
}
// 検証用 URL パラメータ: t=秒 or hh:mm, play=1, view=, cam=lon,lat,h,lookLon,lookLat, sel=
{
  const q = new URLSearchParams(location.search);
  if (q.get('t')) { const [hh, mm] = q.get('t').split(':').map(Number); await seek(hh * 3600 + (mm || 0) * 60, false); $('start').hidden = true; }
  const fin = () => { if (fly) { fly.k = 1; camera.position.copy(fly.p1); controls.target.copy(fly.t1); fly = null; controls.update(); } };
  if (q.get('view') && PRESETS[q.get('view')]) { PRESETS[q.get('view')](); fin(); }
  if (q.get('cam')) { presetFrom(...q.get('cam').split(',').map(Number)); fin(); }
  if (q.get('focus')) { focusUnits(q.get('focus').split(',')); fin(); }
  if (q.get('play')) { setPlaying(true); }
  const speed = Number(q.get('speed'));
  if (Number.isFinite(speed) && speed > 0) {
    const select = $('speed');
    if (![...select.options].some(opt => opt.value === String(speed))) select.add(new Option('1秒＝' + speed + '秒', String(speed)));
    select.value = String(speed);
    play.speed = speed;
  }
  if (q.has('zukan')) { zukan.open(q.get('zukan') || undefined); }
}
window.__ready = true;
window.__sim = () => SIM;
loop();
