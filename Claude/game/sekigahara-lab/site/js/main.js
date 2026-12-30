// 関ヶ原 1600 — 描画と再生（部隊シミュは sim.js、史実シナリオは scenario.js）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { openKaisetsu } from './kaisetsu.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Engine, PRESETS_Q, U, RZ } from './engine.js';
import { makeWorld, rand } from './world.js';
import { makeOuter } from './outer.js';
import { makeTroops } from './troops.js';
import { makeSound } from './sound.js'; import { findStage, findRoad, sightCost } from './basho.js'; import { makeOpening } from './opening.js';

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
function ll2xz(lon, lat) {
  return [(lon - CLON) / (M.east - M.west) * SX, (CLAT - lat) / (M.north - M.south) * SY];
}
const OUTER = makeOuter({ M, DEM }); // 地図の外側（data/outer.js）。原点と縮尺は今のまま
function heightAt(x, z) {
  if (Math.abs(x) > SX / 2 || Math.abs(z) > SY / 2) return OUTER.heightAt(x, z);
  const u = Math.min(Math.max((x / SX + 0.5) * (DW - 1), 0), DW - 1.001);
  const v = Math.min(Math.max((z / SY + 0.5) * (DH - 1), 0), DH - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = DEM[j * DW + i], b = DEM[j * DW + i + 1], c = DEM[(j + 1) * DW + i], d = DEM[(j + 1) * DW + i + 1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}


// 2秒の歩幅が斜面に沿っても 2.8m に届かないことを保証できるときだけ、
// 始点・中点・終点の標高を省く。静的な DEM の2×2セルごとに下限を記録する。
const safeFootstep = (() => {
  const sx = (DW - 1) / SX, sz = (DH - 1) / SY;
  const cols = Math.ceil((DW - 1) / 2), rows = Math.ceil((DH - 1) / 2);
  if (!(sx > 0 && sz > 0 && sx <= 1 && sz <= 1 && SX < 1e6 && SY < 1e6 &&
        cols * rows <= 8 * 1024 * 1024)) return null;
  const limits = new Uint8Array(cols * rows), rx = Math.ceil(3 * sx), rz = Math.ceil(3 * sz);
  function limit(i, j) {
    // 3m の余白に始点からの線分が収まる。地図の端や外側では必ず元の計算に戻す。
    const l = i * 2 - rx, r = i * 2 + 2 + rx, t = j * 2 - rz, b = j * 2 + 2 + rz;
    if (l < 0 || t < 0 || r >= DW || b >= DH) return 1;
    let gx = 0, gz = 0;
    for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) {
      const p = y * DW + x, h = DEM[p];
      if (x < r) gx = Math.max(gx, Math.abs(DEM[p + 1] - h));
      if (y < b) gz = Math.max(gz, Math.abs(DEM[p + DW] - h));
    }
    // 双線形補間の各偏微分は両側の辺の勾配の間。実長の上界に丸めの余裕を残す。
    const stretch = Math.sqrt(1 + (gx * sx) ** 2 + (gz * sz) ** 2);
    return 1 + Math.floor(90 * (2.8 - 1e-5) / stretch); // 0 は未計算
  }
  return (x, z, distance) => {
    const i = Math.floor((x / SX + .5) * (DW - 1) / 2);
    const j = Math.floor((z / SY + .5) * (DH - 1) / 2);
    if (i < 0 || i >= cols || j < 0 || j >= rows) return false;
    const k = j * cols + i;
    return distance * 90 <= (limits[k] || (limits[k] = limit(i, j))) - 1;
  };
})();

// ───────────────── レンダラ ─────────────────
const loadEl = document.getElementById('loading'), loadNote = (t, k) => { loadEl.querySelector('p').textContent = t; loadEl.querySelector('i').style.width = k * 100 + '%'; return new Promise((r) => setTimeout(r, 30)); };
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, reversedDepthBuffer: new URLSearchParams(location.search).get('rz') !== '0' }); if (!renderer.extensions.has('EXT_color_buffer_float')) throw Error('float'); }
catch (e) { loadEl.querySelector('p').textContent = 'この端末では描画できません（WebGL2 と浮動小数点の描画先が必要です）'; throw e; }
renderer.extensions.has('OES_texture_float_linear');
document.getElementById('view').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 2, 60000);
const controls = new OrbitControls(camera, renderer.domElement); // 新しい MapControls はドラッグの動き方が違うので、割り当てだけ MapControls と同じにして使う
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.64; // 見上げも許す。地面へのめり込みは毎フレーム防ぐ
controls.minDistance = 0.5;
controls.maxDistance = 16000;
controls.screenSpacePanning = false;
controls.zoomToCursor = false; // ホイールは下の自前処理、ピンチだけ MapControls に任せる
const C = (h) => new THREE.Color(h);
const eng = new Engine(renderer, scene, camera); eng.setQuality({ ...PRESETS_Q[pickQuality().id] }); eng.warm(1);
await loadNote('地形を組み立てています', .1);
const world = makeWorld({ renderer, scene, M, DEM, heightAt, ll2xz, outer: OUTER });
const terrain = world.terrain, treeObstacles = world.treeObstacles;
const worldLoad = world.load(); worldLoad.catch(() => {}); // 絵の展開は、兵を組み立てている間に裏で進む

// ───────────────── 動く部隊のシェーダ ─────────────────
// 左右の列の前・中・後の足元と歩速を受け取り、各兵と指物を同じ持ち場に置く。
// 地面の高さは DEM テクスチャから頂点シェーダで引く。
const CROWD_SAMPLES=13, CROWD_INTERVAL=0.45;
const SHARED = {
  footMap: { value: null }, cohortMap: { value: null }, cohortAlpha: { value: 1 },
  crowdMap: { value: null }, crowdHead: { value: 0 }, crowdPhase: { value: 0 }, crowdTime: { value: 0 },
  shotSubject: { value: new THREE.Vector3() }, uTime: U.uTime, uAnim: { value: 0 },
};
// ───────────────── 部隊の隊形 ─────────────────
const compactScreen = matchMedia('(max-width: 700px), (pointer: coarse) and (max-height: 600px)').matches;
const state = { scale: 1.6, labels: compactScreen ? 'major' : 'all' };
let VIS = []; // 部隊ごとの描画データ
const SMOKE_N = 8000;
const signalSite = ll2xz(136.4587, 35.3720);
await loadNote('兵と馬を組み立てています', .5);
const sound = makeSound(); let soundBoost = 0;
const troops = makeTroops({ scene, eng, W: world, UNITS, ll2xz, heightAt, state, SHARED, N: SMOKE_N, CROWD_SAMPLES, C });
eng.warm(2, troops.warmList());
const smoke = troops.smoke, addCorpse = troops.addCorpse;
function buildArmies() {
  VIS = troops.build(SIM, Footsteps);
  document.getElementById('count').textContent = `兵 ${troops.total.toLocaleString()} 人 ／ ${SIM.companies.filter(c=>!c.unit.hidden).length} 隊・${SIM.cohorts.filter(g=>!g.company.unit.hidden).length.toLocaleString()} 組`;
  buildLabels();
}
function puff(x, z, t, big = 0) {
  const i = smoke.i = (smoke.i + 1) % SMOKE_N;
  smoke.g.attributes.position.setXYZ(i, x, heightAt(x, z) + 2.5, z);
  smoke.g.attributes.aBirth.setX(i, t);
  smoke.g.attributes.aBig.setX(i, big);
  smoke.dirty = true;
  if (big !== 2 && !play.seeking && play.playing) { const n = big ? 1 : 2; for (let k = 0; k < n; k++) sound.at(big ? 'big' : 'gun', x + (Math.random() - .5) * 14, z + (Math.random() - .5) * 14, big ? 1.4 : .75 + Math.random() * .4, Math.random() * .9); }
}
function clearSmoke() { smoke.g.attributes.aBirth.array.fill(-1e9); smoke.dirty = true; }

// ───────────────── シミュレーション（再生） ─────────────────
const HALF = { hx: SX / 2, hz: SY / 2 };
const STANDARD_SPEED = 60;
const play = { opts: { ...DEFAULT_OPTS }, speed: STANDARD_SPEED, playing: false, gameT: T_START, seeking: false, autoCam: true, weather: 'auto' };
let SIM = null, BRAIN = null;
const replayCache=ReplayPoints.cache();
const replayFiles=[{"t":27900,"path":"data/replay/27900-9d10fa974f75.js"},{"t":28800,"path":"data/replay/28800-1233af40a049.js"},{"t":29700,"path":"data/replay/29700-ce3b1c854c4d.js"},{"t":30600,"path":"data/replay/30600-0c944e5e52b5.js"},{"t":31500,"path":"data/replay/31500-141418e18102.js"},{"t":32400,"path":"data/replay/32400-eb1c11295074.js"},{"t":33300,"path":"data/replay/33300-ce00ab4057ce.js"},{"t":34200,"path":"data/replay/34200-71512780341a.js"},{"t":35100,"path":"data/replay/35100-bc91542ff61a.js"},{"t":36000,"path":"data/replay/36000-e0549e249166.js"},{"t":36900,"path":"data/replay/36900-ee085679e6ef.js"},{"t":37800,"path":"data/replay/37800-78747bc5a25e.js"},{"t":38700,"path":"data/replay/38700-425166d187d7.js"},{"t":39600,"path":"data/replay/39600-db8d260cef38.js"},{"t":40500,"path":"data/replay/40500-300c121224de.js"},{"t":41400,"path":"data/replay/41400-6106a5cc5f69.js"},{"t":42300,"path":"data/replay/42300-63f36736ed6c.js"},{"t":43200,"path":"data/replay/43200-df9249e2c770.js"},{"t":44100,"path":"data/replay/44100-d9242df0d621.js"},{"t":45000,"path":"data/replay/45000-c41ef1c79be6.js"},{"t":45900,"path":"data/replay/45900-12d1f3802796.js"},{"t":46800,"path":"data/replay/46800-5fa4b37ce1f1.js"},{"t":47700,"path":"data/replay/47700-00e5bc713803.js"},{"t":48600,"path":"data/replay/48600-2ef4080bcc90.js"},{"t":49500,"path":"data/replay/49500-17d4f45abebc.js"},{"t":50400,"path":"data/replay/50400-e5f644e09ee5.js"},{"t":51300,"path":"data/replay/51300-983cf4f7c57a.js"},{"t":52200,"path":"data/replay/52200-5f09fd84b41e.js"},{"t":53100,"path":"data/replay/53100-502a6ffdc4b2.js"},{"t":54000,"path":"data/replay/54000-3693c3aa6942.js"},{"t":54900,"path":"data/replay/54900-c1826925547c.js"},{"t":55800,"path":"data/replay/55800-badec66b467a.js"},{"t":56700,"path":"data/replay/56700-8a9e9db59e4e.js"}]; // build.py が現行の戦況計算に対応する記録を挿入する。
function initialMarch(u) {
  const groups = u.originalCohorts;
  const width = Math.max(...groups.map(g => Math.abs(g.lx))) + 6;
  const depth = Math.max(...groups.map(g => Math.abs(g.lz))) + 6;
  return createMarch(u, width, depth);
}
function newSim() {
  world?.fence?.reset(Object.keys(DEFAULT_OPTS).every((k) => play.opts[k] === DEFAULT_OPTS[k]));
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
    const x = rout ? g.routOrigin.x + rout.vx * age : (g.calc ?? g).x; // 計算の途中なので、描く位置は calc の側にある
    const z = rout ? g.routOrigin.z + rout.vz * age : (g.calc ?? g).z;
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
  SIM.beat = play.seeking ? null : SHARED.uAnim.value; // 寄せ引きの歩みは画面の時計で進める
  stepSim(SIM, BRAIN);
  Footsteps.stepField(SIM.footwork,SIM_DT,heightAt,safeFootstep);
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
    if (group && !cutWait) puff(group.x, group.z, SIM.t);
  }
  // 硝煙
  for (const u of SIM.units) {
    if (u.status === 'gone' || u.routView || !u.shooters.length) continue;
    const count = Math.min(3, u.shooters.length);
    for (let i = 0; i < count; i++) {
      if (Math.random() > 0.6) continue;
      const group = u.shooters[(SIM.t / SIM_DT + i) % u.shooters.length];
      if (group.role !== 'yumi') puff(group.x, group.z, SIM.t);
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
let lastSpreadTime=0, spreadGoal=new Float32Array(0), spreadMoving=false;
// 列のほどけ具合は、時計が遅い時も毎コマ少しずつ変える。戦況の刻みで段をつけると、兵がまとめて後ろへ跳ぶ
function easeSpread() {
  const dt=SHARED.crowdTime.value-lastSpreadTime; lastSpreadTime=SHARED.crowdTime.value;
  const tex=SHARED.cohortMap.value; if (!spreadMoving || dt<=0 || !tex) return;
  const data=tex.image.data, step=Math.min(dt,0.1)*0.22; spreadMoving=false;
  for (let id=0;id<spreadGoal.length;id++) { const goal=spreadGoal[id], i=id*12+8, now=data[i]; if (goal<0 || now<0 || now===goal) continue; data[i]=now+Math.max(-step*2,Math.min(step*.36,goal-now)); spreadMoving=true; }
  if (spreadMoving) tex.needsUpdate=true;
}
function updateCohortMap(a, rate) {
  SHARED.cohortAlpha.value=a;
  const reset=uploadedSim!==SIM || uploadedSeek!==seekVersion;
  updateCrowdHistory(a,rate,reset);
  if (reset) lastSpreadTime=SHARED.crowdTime.value; else easeSpread();
  if (uploadedSim===SIM && uploadedTick===SIM.t && uploadedSeek===seekVersion) return;
  const h=Math.ceil(SIM.cohorts.length/64);
  let tex=SHARED.cohortMap.value;
  if(!tex || tex.image.height!==h) {
    if(tex)tex.dispose();
    tex=new THREE.DataTexture(new Float32Array(192*h*4),192,h,THREE.RGBAFormat,THREE.FloatType);
    SHARED.cohortMap.value=tex;
  }
  const data=tex.image.data;
  if (spreadGoal.length!==SIM.cohorts.length) spreadGoal=new Float32Array(SIM.cohorts.length).fill(-1);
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
    const spread=u.routView?1:g.ease!==undefined?g.ease:followsRoadColumn(u)?(engaged?0.60:0.22):(engaged?1:0.35);
    const previous=data[i+8];
    data[i+8]=reset || previous<0 || Math.abs(spread-previous)<0.004 ? spread : previous;
    spreadGoal[g.id]=spread; if (data[i+8]!==spread) spreadMoving=true;
    data[i+9]=g.cohesion;data[i+10]=g.rankYaw;
    if (quietSamples[g.id]===CROWD_SAMPLES && !u.routView && g.phase!=='contact' &&
        g.x===g.px && g.z===g.pz && g.rankYaw===g.prevRankYaw) { data[i+8]=-1; spreadGoal[g.id]=-1; }
    data[i+11]=g.fled>0?-g.fled:0; // 負の値＝総崩れで走り出してからの秒。旗持ちが旗を捨てる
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
function captureReplayPoint() { replayCache.save(SIM.t,ReplayPoints.pack(SIM,replayVisual())); }
function replayVisual() {
  const attrs=smoke.g.attributes, smokePoints=[];
  for (let i=0;i<SMOKE_N;i++) {
    const born=attrs.aBirth.getX(i);
    if (SIM.t-born<=480 && born<=SIM.t) smokePoints.push([i,...[attrs.position.getX(i),attrs.position.getZ(i),born,attrs.aBig.getX(i)].map(v=>Math.round(v*10)/10)]);
  }
  return {anim:SHARED.uAnim.value,smokePoints,smokeIndex:smoke.i};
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
// 見る人が時刻を飛ばす。止めていた時は止めたまま、流していた時は流したまま。続けて押した分は足していく
let jumpTo = null;
async function jump(t) {
  const goal = Math.round(Math.max(T_START, Math.min(+$('seek').max, t)) / SIM_DT) * SIM_DT, was = jumpTo ? jumpTo.was : play.playing, me = jumpTo = { t: goal, was };
  $('clock').textContent = hhmm(goal); $('seek').value = goal; $('timeline').classList.add('jumping'); $('notice').hidden = true;
  const ok = await seek(goal); if (jumpTo !== me) return; jumpTo = null; $('timeline').classList.remove('jumping'); if (ok && was && !SIM.over) setPlaying(true); eng.fresh = 1;
}
// 札の立つ出来事を順に渡る。出来事の少し前へ着く
function jumpEvent(d) {
  const now = jumpTo?.t ?? play.gameT, L = [...new Set(forecast.log.filter((e) => evInfo(e)?.slow).map((e) => Math.max(T_START, e.t - 40)))].sort((a, b) => a - b), t = d > 0 ? L.find((x) => x > now + 45) : L.findLast((x) => x < now - 90);
  if (t === undefined) say(d > 0 ? 'この先に、大きな出来事はありません' : 'ここより前に、大きな出来事はありません', 2600); else jump(t);
}
async function seek(t, interactive = true) {
  if (hot?.peek) dropPeek(true);
  const version = ++seekVersion;
  openingSkipped = false;
  cameraScene = null;
  manualCamera = false;
  trackingRetreat = false;
  $('dispatch').hidden = true;
  $('summary').hidden = true;
  fly = null;
  pendingCards.length = 0;
  highlightLeft = 0; endingDue = null;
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
    troops.resetCorpses(); clearSmoke();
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
const cardEl = document.getElementById('card'), cardUp = () => !cardEl.hidden && !cardEl.classList.contains('cine'), cardBox = () => cardUp() ? cardEl.getBoundingClientRect() : new DOMRect(), // 画面いっぱいの札は、構図の計算では無いものとして扱う
  logEl = document.getElementById('log');
let activeScene = null;
// 勝敗を動かす場面の出だしだけ、標準再生を実時間3秒間、4分の3の速さにする。
const highlightEvents = new Set(['kobaya_betray', 'kobaya_early', 'shimazu_shoot', 'konishi_flee', 'ukita_flee']);
const retreatMessages = new Set(['breakout', 'breakout_ieyasu', 'pursuit', 'sutegamari', 'sute_first', 'sute_again',
  'ii_wound', 'honda_fall', 'chojuin', 'toyohisa_stand', 'toyohisa_die', 'shimazu_escape']);
// 戦の流れを変えた出来事。上の説明を赤で出す。ほかはすべて灰色
const TURNS = new Set(['nukegake', 'fukushima_first', 'sakon', 'kobaya_betray', 'kobaya_early', 'four_betray', 'yoshitsugu', 'konishi_flee', 'ukita_flee', 'mitsunari_flee', 'east_win', 'breakout', 'ii_wound',
  'kobaya_neutral', 'kobaya_west', 'shimazu_join', 'mori_descend', 'mori_rear', 'kobaya_breakthrough', 'ieyasu_withdraw', 'west_win', 'draw']);
// 説明を読み終えるのに要る時間（題を見つける間も入れる）
const readMs = (info) => Math.max(4000, info.body.replace(/<[^>]*>/g, '').length * 110) + 600;
let highlightLeft = 0;
const pendingCards = [];
const openingOrder = ['intro', 'intro_night', 'fuwa', 'hidetada', 'otsu'];
const openingCards = ['intro']; // 自動で出すのはこの1枚だけ。残りは履歴から読める
let openingSkipped = false; // 冒頭の説明を一度でも飛ばしたら、残りも出さない（履歴からは読める）
function evInfo(e) {
  if (e.id === 'west_win' && e.withdrawal) return EVENTS.west_win_withdrawal;
  if (e.id === 'ieyasu_withdraw' && e.fallBackMeters) {
    const info = EVENTS[e.id], meters = Math.round(e.fallBackMeters / 10) * 10;
    return { ...info, body: '本陣を約' + meters + 'm下げても小早川と毛利が追いすがり、立て直せない。家康は残る兵をまとめて戦場から退く。' };
  }
  if (e.id === 'kobaya_west' && e.pincer) return EVENTS.kobaya_west_pincer;
  if (e.id === 'konishi_flee' && e.alone) return EVENTS.konishi_flee_alone;
  if (e.displaced && (e.id === 'kobaya_breakthrough' || e.id === 'east_line_crack')) {
    const info = EVENTS[e.alone ? e.id + '_alone' : e.id], ids = ['kobayakawa',...e.displaced];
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
  li.className = 'tag-' + info.tag; li.dataset.id = e.id;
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
  if (!play.seeking && (CUTS[e.id] || e.id === 'toi_deppo' || e.id === 'breakout')) soundBoost = 1;
  const info=evInfo(e);
  if (!info) return;
  SIM.cardHistory.push([SIM.log.length-1,info]);
  addHistoryEntry(info,e);
  if (pv) return;
  if (e.id === 'intro') openingSkipped = false;
  if (play.seeking || (openingOrder.includes(e.id) && (openingSkipped || !openingCards.includes(e.id)))) return;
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
  if (hot?.peek) dropPeek(true); // 出来事が起きたら、合間の寄りはそこで切り上げる
  // 東軍が勝てば家康の「兜の緒」の後、西軍の勝ちと引き分けではその知らせを読み終えた所から、結びの映像へ入る
  if (e.id === 'finale') { endingDue = sideTotals(SIM); return; } // 三成たちのその後を語る図は、履歴から読める
  const totals = e.id === 'west_win' || e.id === 'draw' ? sideTotals(SIM) : null;
  // 隊列の位置が肝心な三場面は、追手がその場所にいるうちに映す。直前の解説は履歴から再生できる。
  if (activeScene && !activeScene.late && (e.impact || e.rearGroup != null)) {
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
function clearTalks() { fly?.path?.lead && (fly.path.stop(), fly = null); nextLead = null; cutWait = null; talks.length = 0; talkEl.replaceChildren(); }
// 台詞の長さに応じて一人ずつ出し、前の台詞も次の台詞が終わるまで読めるように残す。
function queueTalk(info, e, seen = false) {
  const lines = seen ? LINES[e.id]?.slice(CUTS[e.id]?.said ?? 0) : LINES[e.id]; // 差し込みの中で言い終えた台詞は繰り返さない
  if (!lines?.length) return 0;
  const unitOf = (who) => (CARD_FACES[who] ? PERSON_UNIT[who] ?? who : null);
  const named = lines.map(([who]) => unitOf(who));
  const fallback = (info.who ?? []).map(unitOf).find(Boolean) ?? info.focus?.[0];
  const scale = info.talkTimeScale ?? TALK_TIME_SCALE;
  let t = info.map === 'hidetada' ? Number(cardEl.querySelector('[data-cine]').dataset.end) * 1000 + 1600 : 900; // 冒頭の地図は、見終えてから話し出す
  const units = lines.map(([who, , visiting], i) => { let u = visiting ?? e.speakerUnit ?? named[i]; for (let k = 1; !u && k < lines.length; k++) u = named[i - k] ?? named[i + k]; return u ?? fallback; });
  const leads = play.autoCam && !cardEl.classList.contains('cine') && !e.place && e.speakerGroup == null && !cameraScene?.keep && !pv, able = units.map((u) => leads && canLead(u));
  if (able[0]) t = seen ? DIVE * 1000 + 250 : readFirst(info); // 説明を読む間に、どこの誰の話かを見せる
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
    const hop = i && able[i] && units[i - 1] !== unit ? hopBetween(units[i - 1], unit) : 0; if (hop > 0) t += hop * 1000;
    const wait = (info.lineWait?.[i] ?? 0) * 1000; t += wait; // 返事の前に、戦いの様子を挟む
    if (CARD_FACES[who]) setTimeout(() => troops.prepKit(who), 60 + i * 60); // 寄りの形は、台詞の前に用意しておく
    const it = { el, who, unit, pointer, bubble: el.querySelector('.tb'), t0: t, t1: t + dur, lead: able[i], hop, wait };
    t += dur + 350 * scale;
    return it;
  });
  nextLead = able[0] ? units[0] : null; const start = performance.now();
  const fadeAt = start + items.at(-1).t1 + 1800 * scale;
  talks.push({ event: e, items, start, fadeAt, end: fadeAt + 1200 });
  return fadeAt + 1200 - start;
}
// ───── アップの前に、場所を見せる ─────
const DIVE = 2.8; let nextLead = null, cutWait = null;
const readFirst = (info) => THREE.MathUtils.clamp(info.body.replace(/<[^>]*>/g, '').length * 75, 4500, 9000) + DIVE * 600;
function canLead(id) { const l = id && leadOf(id); return !!(l && l.x && l.vis > .5 && SIM.byId[id] && !followingRetreat()); }
// 二人の陣が離れていれば、舞い上がって渡る秒数。近ければ 0（その場で切り返す）
function hopBetween(a, b) { const p = leadOf(a), q = leadOf(b); if (!p || !q) return 0; const D = Math.hypot(p.x - q.x, p.z - q.z); return D < 260 ? 0 : THREE.MathUtils.clamp(3.6 + D / 1500, 3.8, 5.6); }
// 次の話し手の時刻に合わせて、降り始める・渡り始める
function approachLead(talk, now) {
  if (!play.autoCam || manualCamera || draggingMap || movementKeys.size || hot || cine || pv || cameraScene?.event !== talk.event) { if (nextLead && !talk.items.some((q) => q.lead && !q.shown)) nextLead = null; return; }
  const it = talk.items.find((q) => !q.shown); if (!it) return;
  if (it.wait && !it.seen) { const p = talk.items[talk.items.indexOf(it) - 1]; if (p && now > p.t1 + 250) { it.seen = true; p.left = true; clearLeadShot(); document.body.classList.remove('closetalk'); camera.fov = BASE_FOV; camera.updateProjectionMatrix(); fly = null; const o = otaniWatchFrame(); flyCam(o.position, o.target, 2.6); } }
  if (!it.lead || it.dive) return; const i = talk.items.indexOf(it), prev = talk.items[i - 1], span = i ? it.hop : DIVE; if (!(span > 0)) return;
  if (i && now > (prev.t1 + it.t0 - span * 1000) / 2 - 900) nextLead = it.unit;
  const left = (it.t0 - now) / 1000; if (left > span || left <= .05) return; if (i && prev) prev.left = true; it.dive = true; leadShot(it.unit, talk, Math.max(.9, left), it.who);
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
  const scene = cameraScene?.event; if (cameraScene?.solo && (performance.now() < cameraScene.solo || talks.some((q) => q.event === scene))) return false; // 豊久が一人で残る所は、列を追うのをやめて本人へ寄る
  const t = scene?.t ?? SIM.t;
  return t >= SIM.flags.breakoutT && scene?.id !== 'kubi' && scene?.id !== 'finale' &&
    (SIM.flags.kubiT == null || t < SIM.flags.kubiT);
}
// 最後の吹き出しを出すフレームで、次の台詞を待つためのロックを解く。
function camLocked(now = performance.now()) {
  const talk = talks[0];
  return play.autoCam && !manualCamera && !!talk && now < talk.start + talk.items.at(-1).t0;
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
  it.pointer.hidden = RZ.out(camera, point.z) || px < left || px > right || py < top || py > bottom;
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
  const time = performance.now(); if (cutWait && time >= cutWait.at && !cine && !hot && !pv) cutWait.go();
  while (talks.length && time > talks[0].end) {
    const finished = talks.shift();
    for (const it of finished.items) it.el.remove();
    if (closeTalk === finished) endLeadShot(finished);
    if (finished.event.id === 'yoshitsugu' && cameraScene?.event === finished.event &&
        play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
      frameAfterYoshitsugu();
      if (activeScene) activeScene.closingFlight = fly;
    }
    if (finished.event.id === 'ukita_flee' && !watchCollapse(finished.event) && cameraScene?.event === finished.event &&
        play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
      const column = advancingOnSasao(SIM.flags.sasaoAdvance?.id);
      if (column?.order.target === 'ishida') {
        cameraScene.shot = 'sasao';
        frameSasao(column);
        activeScene.closingFlight = fly;
      }
    }
    if (finished.event.id === 'bento' && play.autoCam && !manualCamera && !draggingMap && !movementKeys.size) {
      // 広家の独白が消えてから南宮山を離れ、交戦中の平地を見渡して場面を結ぶ。説明は、見渡し終えるまで残す
      const front = ['otani', 'ukita', 'fukushima', 'konishi', 'shimazu', 'ishida', 'kuroda']
        .filter(id => !isBroken(SIM.byId[id]));
      focusUnits(front, 1500, 0.43, 2.2, true);
      activeScene.closingFlight = fly;
    }
  }
  if (activeScene && !talks.length && !(fly && fly === activeScene.closingFlight) && (cardEl.hidden ||
      ((play.playing || SIM.over) && time >= activeScene.readyAt))) activeScene.finish();
  const talk = talks[0];
  if (!talk) return;
  const now = time - talk.start, placed = []; approachLead(talk, now);
  // 吹き出しを置ける範囲：左の出来事一覧・右のパネル・上のカード・下の再生バーを避ける
  const box = (id) => { const el = document.getElementById(id); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width > 0 ? r : null; };
  const lg = box('log'), pn = box('panel'), cd = cardUp() ? box('card') : null, tl = box('timeline');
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
    if (now < it.t0 || ((signal || cameraScene?.shot === 'ridge' || closeTalk === talk || next?.lead) && next && now >= next.t0) || it.left) { // 寄りでは一人ずつ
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
        retakeCamera();
        if (it.dive && (fly?.lead || fly?.path?.lead)) {
          // もう降りてきている
        } else if (signal && !it.lead && !manualCamera && !draggingMap && !movementKeys.size) {
          if (it.unit === 'kobayakawa') focusMountain(['kobayakawa', 'wakisaka']);
          if (it.unit === 'mori') focusMountain(EVENTS.bento.focus);
        } else if (!manualCamera && leadShot(it.unit, talk, 0, it.who)) {
          // 話す武将の前へ、地上の目線で切り返す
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
    if (closeTalk === talk) { x = innerWidth / 2; y = innerHeight - (innerWidth <= 900 ? 70 : 104); }
    placed.push({ x, y, w, h });
    it.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}
function showCard(info, e, totals = null, fromHistory = false, seen = false) {
  if (!fromHistory && (mode !== 'drama' || hot || cine)) { if (totals) endingDue = totals; return; } // 自由視点と激戦では解説で止めない
  const cut = !fromHistory && !seen && wantCut(e), late = cut && CUTS[e.id].late;
  if (late) { // 題も本文も履歴も伏せたまま、誰の所へ行くかだけを見せて場面へ入る。説明は場面の後に出る（飛ばした時も同じ）
    closeCard(); const li = logEl.querySelector(`li[data-id="${e.id}"]`); if (li) li.hidden = true;
    cameraScene = { event: e, shot: info.shot }; retakeCamera(); if (!manualCamera) focusEvent(info, e);
    activeScene = { info, eventTime: e.t, finish() {}, readyAt: Infinity, paceUntil: Infinity, closingShot: 0, retreatLead: 0, late: true };
    nextLead = info.focus?.[0] ?? null; cutWait = { at: performance.now() + 2400, go() { cutWait = null; nextLead = null; cutIn(CUTS[e.id], info, e, totals); } }; return;
  }
  const extra = e.id === 'shimazu_escape' && e.n !== undefined ? `<p class="num">戦場を離れた島津勢：約${e.n}人</p>` : '';
  // 札は「もしも」「異説」の分岐だけに出す。史実・通説・逸話の区別は図鑑の側に任せる
  const branch = info.tag === 'もしも' || info.tag === '異説' ? `<i class="tag tag-${info.tag}">${info.tag}</i>` : '';
  const opening = !fromHistory && openingOrder.includes(e.id);
  cardEl.style.setProperty('--rev', 0); cardEl.style.setProperty('--n', info.title.length);
  cardEl.innerHTML = `<div class="meta"><time>${hhmm(e.t)}　${koku(e.t)}</time>${branch}</div>
    <h2>${info.title}</h2>${info.cine ? `<div class="cine-wrap">${cardMaps(info.map)}<p class="cine-copy">${info.body.replace(/\d+/g, '<i>$&</i>')}</p></div>` : info.map ? `<div class="withmap">${cardMaps(info.map)}<div class="map-copy"><p>${info.body}</p>${extra}</div></div>` : `<p>${info.body}</p>${extra}`}
    <div class="card-actions"><span role="status"></span>${opening ? `<button type="button" data-next>次へ</button><button type="button" class="go" data-skip>関ヶ原、開戦へ</button>` : '<button type="button" data-next>次に進む</button>'}</div>`;
  cardEl.classList.toggle('wide', !!info.map);
  cardEl.classList.toggle('cine', !!info.cine); cardEl.classList.toggle('turn', !info.cine && TURNS.has(e.id)); cardEl.classList.toggle('open', opening && info.map === 'opening');
  runCardAnim(cardEl);
  // 動く地図の間は控えめな「スキップ」。終わったら押したくなる「次へ」に変える
  const nextBtn = cardEl.querySelector('[data-next]'), cineFig = cardEl.querySelector('[data-cine]');
  if (cineFig) {
    nextBtn.textContent = 'スキップ';
    nextBtn.className = 'skip';
    nextBtn.hidden = opening; // 冒頭の札で途中に押せるのは「関ヶ原、開戦へ」だけ
  }
  cardEl.hidden = false;
  cardEl.scrollTop = 0;
  cameraScene = { event: e, shot: info.shot, solo: e.id === 'toyohisa_stand' ? performance.now() + 1500 : 0 };
  if (play.autoCam) retakeCamera(); // ドラマでは演出を優先する。視点を動かされたくない人は自由視点で見る
  if (play.autoCam && !manualCamera) focusEvent(info, e);
  if (cut) { // 先に説明と場所を見せ、札を出したまま専用の場面へ入る
    activeScene = { info, eventTime: e.t, finish() {}, readyAt: Infinity, paceUntil: Infinity, closingShot: 0, retreatLead: 0 };
    nextLead = info.focus?.[0] ?? null; const go = () => { cutWait = null; nextLead = null; cutIn(CUTS[e.id], info, e, totals); };
    cutWait = { at: performance.now() + THREE.MathUtils.clamp(info.body.length * 40, 3200, 5200), go }; nextBtn.onclick = go; return;
  }
  const shown = seen && CUTS[e.id]?.k === 'shimazu'; // 撃たれる所はもう見せたので、同じ場面を重ねない
  const talkTime = shown ? 0 : queueTalk(info, e, seen);
  const finish = () => {
    if (opening && e.id === openingCards.at(-1) && !openingSkipped) { skipOpening(true); return; } // 最後の一枚を見終えたら、そのまま開戦へ
    closeCard();
    if (totals) endingDue = totals;
    const next = pendingCards.shift();
    if (next) showCard(next.info, next.e, next.totals);
  };
  // 戦場では、台詞とその余韻が終わればクリックを待たず次の出来事へ進む。
  const late2 = shown && CUTS[e.id].late, readTime = late2 ? readMs(info) : shown ? 3600 : Math.max(talkTime || 9000, readMs(info));
  const now = performance.now();
  const readUntil = now + readTime;
  const closingShot = e.id === 'bento' ? 2.2 : e.id === 'ukita_flee' ? 1.8 : 0;
  const scene = { info, eventTime: e.t, finish, readyAt: cineFig ? Infinity : readUntil, readBy: shown && !late2 ? 0 : now + readMs(info),
    paceUntil: Math.max(readUntil, cineFig ? now + Number(cineFig.dataset.end) * 1000 + 2500 : 0),
    closingShot };
  activeScene = scene;
  scene.retreatLead = retreatMessages.has(e.id) && !shown ? 3 : 0;
  // 履歴から開き直すときも、動き出す時刻にだけ減速を合わせる。
  if (e.t === SIM.t && highlightEvents.has(e.id)) highlightLeft = 3;
  if (cineFig) cineFig.addEventListener('cine-end', () => {
    nextBtn.textContent = '次へ';
    nextBtn.className = opening ? 'skip' : 'next';
    nextBtn.hidden = opening && e.id === openingCards.at(-1);
    if (opening && !openingSkipped) { skipOpening(true); return; } // 曲の一打と同時に開戦
    scene.readyAt = performance.now() + 2500;
    scene.paceUntil = Math.max(readUntil, scene.readyAt);
  }, { once: true });
  if (opening) cardEl.querySelector('[data-skip]').onclick = () => skipOpening();
  nextBtn.onclick = () => {
    // 解説はすぐに閉じる。発話中なら最後のフェードで updateTalk が次の場面へ送る。
    cardEl.hidden = true;
    if (!talks.length) finish();
  };
}
// 冒頭の説明をまとめて飛ばし、朝霧の盆地から本編を始める
let openCam = null;
function openingStep() { // 冒頭の札の時計に合わせて、後ろの戦場のカメラを切り替える
  const fig = openingSkipped || cardEl.hidden || !cardEl.querySelector('[data-skip]') ? null : cardEl.querySelector('[data-cine="opening"]');
  if (!fig?.t0 || hot || cine || pv) { if (openCam) { openCam = null; camera.fov = BASE_FOV; camera.updateProjectionMatrix(); } return; }
  openCam ??= makeOpening({ troops, camera, controls, heightAt, eng, get SIM() { return SIM; } });
  if (openCam.step((performance.now() - fig.t0) / 1000)) { fly = null; const f = U.uFogP.value, k = openCam.view.mist; f.y *= k; f.x *= .35 + .65 * k; }
}
function skipOpening(natural) {
  openingSkipped = true; sound.prelude(false, natural === true ? 'ring' : true); if (openCam) { openCam = null; camera.fov = BASE_FOV; camera.updateProjectionMatrix(); }
  clearTalks();
  const rest = pendingCards.filter(({ e }) => !openingOrder.includes(e.id));
  pendingCards.length = 0; pendingCards.push(...rest);
  activeScene ? activeScene.finish() : closeCard();
  // 説明だけの時間は通常のシミュレーションで送る。出来事の時刻・戦況・履歴は通常再生と共通。
  while (!activeScene && !SIM.over && !SIM.log.some((e) => e.id === openingOrder.at(-1))) simStep();
  play.gameT = SIM.t;
  if (!activeScene && play.autoCam && !manualCamera) PRESETS.east();
}
// 札の操作：Enter で先へ、Esc で閉じる。冒頭の札ではどちらも開戦へ。画面いっぱいの札では Space も Enter と同じ
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !cardEl.getClientRects().length || cardEl.hidden || $('zukan')?.hidden === false) return;
  const on = e.target.closest?.('button, a, input, select, textarea, summary'), full = cardEl.classList.contains('cine');
  if (e.key !== 'Escape' && (on || !(e.key === 'Enter' || (full && e.code === 'Space')))) return;
  const skip = cardEl.querySelector('[data-skip]'), next = cardEl.querySelector('[data-next]');
  e.preventDefault(); e.stopImmediatePropagation();
  (skip ?? next).click();
}, true);
// 説明を後に出す場面で伏せていた履歴を、説明と一緒に出す
function unveilLog() { for (const li of logEl.querySelectorAll('li[hidden]')) li.hidden = false; }
function closeCard() {
  unveilLog();
  activeScene = null;
  cardEl.hidden = true;
}
// 結びの一枚絵：映像の最後の画をそのまま残し、勝敗・この戦いを動かした武将・三つの行き先を直接のせる
const RESULT = { E: '東軍の勝利', W: '西軍の勝利', D: '決着つかず' };
const SUMMARY_KEY = [
  ['otani', { E: '裏切りを読み、最後まで戦った', W: '小早川の裏切りを退けた', D: '持ち場を守り抜いた' }],
  ['ishida', { E: '西軍を率い、敗れて斬首', W: '西軍を勝利に導いた', D: '笹尾山を守り抜いた' }],
  ['ieyasu', { E: '勝者。直属の3万は最後まで温存した', W: '敗れて江戸へ退く', D: '決着つかず、陣を引く' }],
  ['kobayakawa', { E: '寝返りで勝敗を決めた', W: '動きが勝敗を分けた', D: '最後まで迷い続けた' }],
  ['shimazu', { E: '敵中を突破して薩摩へ', W: '鬼島津の名を残した', D: '最後まで陣を崩さなかった' }],
];
function showSummary(T) {
  showVariants();
  try { localStorage.setItem(clearKey, '1'); } catch { /* 今回の解放状態は画面に残る。 */ }
  const w = SIM.result?.winner, key = w === 'E' || w === 'W' ? w : 'D', max = Math.max(T.W.n0, T.E.n0), man = (n) => Math.round(n).toLocaleString();
  const side = (k, name) => { const n0 = T[k].n0, killed = Math.min(n0, T[k].killed);
    return `<div class="sm-side ${k}"><b>${name}</b><span class="sm-bar" style="width:${(n0 / max * 100).toFixed(1)}%"><i style="width:${(killed / n0 * 100).toFixed(1)}%"></i></span><span>兵 ${man(n0)}</span><span>死傷 ${man(killed)}</span><span>残った兵 ${man(n0 - killed)}</span></div>`; };
  const el = $('summary'), on = (sel, f) => { el.querySelector(sel).onclick = f; };
  el.className = 'win-' + key;
  el.innerHTML = `<header class="sm-head"><p>慶長5年9月15日　関ヶ原</p><h2>${RESULT[key]}</h2><p class="sm-when">${w === 'E' || w === 'W' ? `決着 ${hhmm(SIM.result.t)}（${koku(SIM.result.t)}）　開戦からおよそ${Math.round((SIM.result.t - 8 * 3600) / 360) / 10}時間` : '日が暮れて、勝敗は翌日へ持ち越された'}</p>
      <div class="sm-sides">${side('W', '西軍')}${side('E', '東軍')}</div><p class="caveat">死傷はこの再現での数。史料では西軍約8千、東軍約4千などとされ、諸説ある。</p></header>
    <div class="sm-lords" role="group" aria-label="この戦いを動かした武将">${SUMMARY_KEY.map(([id, txt]) => { const d = CARD_FACES[id]; return `<button type="button" class="${d.side}" data-zk="${id}" title="${d.name}（図鑑で読む）"><img src="img/faces/${d.portrait ?? id + '.jpg'}" alt=""><b>${d.name}</b><small>${txt[key]}</small></button>`; }).join('')}</div>
    <nav class="sm-choices"><button type="button" data-go="book"><b>武将図鑑</b><small>この日を戦った武将たちの、顔と逸話</small></button><button type="button" data-go="cg"><b>CG技術解説</b><small>この戦場を、どう描いているか</small></button><button type="button" data-go="if"><b>もしも</b><small>${['west', 'neutral'].includes(play.opts.kobaya) ? '小早川が寝返っていたら' : '小早川が動かなかったら'}</small></button></nav>
    <p class="sm-links"><button type="button" data-go="title">タイトルへ戻る</button><button type="button" data-go="again">もう一度見る</button><button type="button" data-go="field">戦場を眺める</button></p>
    <section class="sm-ifs" hidden><h3>もしも</h3><p>条件を変えると、合戦の行方が変わる。</p><div class="sm-box"></div><button type="button" data-go="ifback">戻る</button></section>`;
  el.querySelectorAll('[data-zk]').forEach((b) => { b.onclick = () => zukan.open(b.dataset.zk, true); });
  on('[data-go="book"]', () => zukan.open(undefined, true)); on('[data-go="cg"]', visitCgGuide); on('[data-go="if"]', () => showIfs(true)); on('[data-go="ifback"]', () => showIfs(false));
  for (const to of ['title', 'again', 'field']) on(`[data-go="${to}"]`, () => leaveEnding(to));
  el.hidden = false; if (!ending?.quiet) el.querySelector('[data-go="book"]').focus({ preventScroll: true });
}
// 設定の「異説・もしも」を、一枚絵の上へ借りてくる。閉じる時と一枚絵を離れる時に返す
function showIfs(on) {
  const el = $('summary'), box = $('variants'), sheet = el.querySelector('.sm-ifs'); if (!sheet) return;
  if (on) { sheet.querySelector('.sm-box').append(box); sheet.hidden = false; box.querySelector('select')?.focus({ preventScroll: true }); }
  else { if (box.parentElement !== $('variantToggle')) $('variantToggle').append(box); if (!sheet.hidden) { sheet.hidden = true; el.querySelector('[data-go="if"]').focus({ preventScroll: true }); } }
}
// CG技術解説：章の動画の一覧を、いまの画の上に開く。開いている間は合戦と音を止め、閉じたら元の続きから
function openCgGuide() { const was = play.playing; if (was) setPlaying(false); sound.hide(true); openKaisetsu(() => { sound.hide(document.hidden); if (was) setPlaying(true); if (ending?.shown) { $('summary').classList.add('read'); ending.idle = 0; } }); }
function visitCgGuide() { if (ending && !ending.busy) openCgGuide(); }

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
  if (L.t0 !== title) { L.t0 = title;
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
  if (L.next !== (nextLead === u.id) || L.nextKey !== key) { L.nextKey = key; L.next = nextLead === u.id; L.el.classList.toggle('next-lead', L.next); }
  const txt = st === 'gone' ? (u.id === 'shimazu' ? '離脱' : u.id === 'toyohisa' ? '討死' : u.hidden ? '全滅' : '潰走') : Math.round(u.n); if (txt !== L.txt) { L.txt = txt; L.n.textContent = txt.toLocaleString(); L.n.classList.toggle('num', typeof txt === 'number'); }
  const bw = (Math.max(0, u.n / u.n0) * 100).toFixed(0) + '%'; if (bw !== L.bw) L.bar.style.width = L.bw = bw;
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
    const q = V.q ??= troops.leads.find((l) => l.u.id === V.unitId); let [ax, az] = men ? [men.x, men.z] : q?.fx !== undefined ? [q.fx, q.fz] : marchPosition(u.march, V.anchorL[0], V.anchorL[1], a); // 名札は大将に付ける
    const rout = V.mats.uni.uRout.value;
    ax += rout.x * rout.z; az += rout.y * rout.z;
    L.anchor ??= new THREE.Vector3();
    L.anchor.set(ax, heightAt(ax, az) + (u.hidden ? 8 : V.label ? 40 : 12), az);
    tmp.copy(L.anchor);
    const d = camPos.distanceTo(tmp);
    tmp.project(camera);
    const minor = army.n0 < 3000 && d > 3500;
    const hide = RZ.out(camera, tmp.z) || state.labels === 'none' || (state.labels === 'major' && minor) ||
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
let fly = null, hot = null, cine = null, pv = null, mode = 'drama', closeTalk = null;
// カードを閉じても場面は続く。次の出来事かシークで視点を引き渡す。
let cameraScene = null;
let manualCamera = false, lastTouch = -1e9;
// ドラマの出来事と台詞は、操作の途中でもカメラを取り戻す
function retakeCamera() { manualCamera = false; if (!draggingMap && !movementKeys.size) return; movementKeys.clear(); if (draggingMap) { draggingMap = false; controls.enabled = false; controls.enabled = true; } }
function takeCameraControl() {
  if (cine || pv) return; if (hot?.peek) dropPeek(false); if (hot) hot.auto = false; if (closeTalk) { clearLeadShot(); document.body.classList.remove('closetalk'); camera.fov = BASE_FOV; camera.updateProjectionMatrix(); } // 激戦区でも、触った時点で自由に動かせる
  lastTouch = performance.now(); manualCamera = true; // 台詞の途中でも、触った時点で操作を渡す
  fly?.path?.stop?.(); fly = null;
}
const movementKeys = new Set();
let draggingMap = false;
const editingControl = (el) => el?.isContentEditable || el?.matches?.('select, input, textarea');
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftLeft', 'ShiftRight'];
addEventListener('keydown', (e) => {
  if (!MOVE_KEYS.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || editingControl(e.target)) return;
  movementKeys.add(e.code);
  if (e.code.startsWith('Shift')) return;
  e.preventDefault();
  if (tour) stopTour();
  takeCameraControl(); camUsed(/^Arrow/.test(e.code) ? 'turn' : 'move');
});
addEventListener('keyup', (e) => { if (movementKeys.delete(e.code)) lastTouch = performance.now(); });
addEventListener('focusin', (e) => { if (editingControl(e.target)) movementKeys.clear(); });
// 動かし方の案内。画が4秒止まったら出し、9秒で引っこめる。動かした人には3日間出さない
const CAMK = 'sekigahara-cam-known', HOLD = 3 * 864e5, hint = { still: 0, on: 0, wait: 0, n: 0, bye: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), until: 0 };
try { hint.until = +localStorage.getItem(CAMK) || 0; } catch { /* 保存できない所では、この回だけ覚える */ }
function camUsed(kind) { // 自分で動かした＝もう知っている
  hint.until = Date.now() + HOLD; try { localStorage.setItem(CAMK, String(hint.until)); } catch { /* 同上 */ }
  if (hint.on > 0) { for (const e of document.querySelectorAll(`#camHint [data-k="${kind}"]`)) e.classList.add('did'); hint.bye ||= 2.4; }
}
{ const el = renderer.domElement; let d = null; const far = (e) => d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12;
  el.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, b: e.button, n: (d?.n ?? 0) + 1 }; }, true); addEventListener('pointermove', (e) => { if (!far(e)) return; camUsed(d.n > 1 ? 'zoom' : d.b === 2 || e.ctrlKey || e.shiftKey ? 'turn' : 'pan'); d = { ...d, x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { d = null; }, true); addEventListener('wheel', (e) => { if (e.target === el) camUsed('zoom'); }, { passive: true, capture: true }); }
function stepCamHint(dt) {
  const el = document.getElementById('camHint'), c = camera, still = hint.p.distanceTo(c.position) < Math.max(.02, clearance() * .0006) && Math.abs(hint.q.dot(c.quaternion)) > .9999995; hint.p.copy(c.position); hint.q.copy(c.quaternion);
  const free = play.playing && !play.seeking && !fly && !hot && !cine && !pv && !fps && !tour && !ending && !closeTalk && !activeScene && !talks.length && document.getElementById('start').hidden && !document.body.classList.contains('panel-open') && !document.body.classList.contains('log-open');
  if (hint.on > 0) { hint.on += dt; if (hint.bye) hint.bye -= dt; if ((hint.bye && hint.bye <= 0) || (!hint.bye && (!still || hint.on > 9)) || !free) { hint.on = 0; hint.bye = 0; hint.still = 0; hint.wait = [60, 180, 600][Math.min(hint.n++, 2)]; el.classList.remove('on'); } return; }
  hint.wait = Math.max(0, hint.wait - dt); hint.still = free && still ? hint.still + dt : 0;
  if (hint.still > 4 && !hint.wait && Date.now() > hint.until) { for (const e of el.querySelectorAll('.did')) e.classList.remove('did'); hint.on = 1e-3; hint.bye = 0; el.classList.add('on'); }
}
function releaseCameraInputs() {
  movementKeys.clear();
  draggingMap = false;
}
addEventListener('blur', releaseCameraInputs);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseCameraInputs(); });
controls.addEventListener('start', () => { draggingMap = true; zoomLeft = 0; takeCameraControl(); anchorTarget(); });
controls.addEventListener('end', () => { draggingMap = false; lastTouch = performance.now(); });
renderer.domElement.addEventListener('pointercancel', () => { draggingMap = false; });

// ───────── 自由視点 ─────────
// 寄る・動く・回る量は、注視点ではなく実際の地面までの距離から決める。
const CLEAR = 0.8, _fw = new THREE.Vector3(), _ray = new THREE.Vector3();
// 映っている隊が、人と馬の足で付いて行ける時計の上限。遠くは脚が見えないので緩める（troops.js の uLoose と同じ式）
const _see = new THREE.Matrix4();
const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
function paceLimit() {
  const e = _see.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, c = camera.position, sc = troops.U.uScale.value, L = [], y = c.y - clearance(); let all = 0, still = 0; troops.loose = play.autoCam && !manualCamera ? 200 : 420;
  for (const g of SIM.cohorts) {
    if (!g.n || g.routOrigin) continue; const v = hyp(g.x - g.px, g.z - g.pz) / SIM_DT;
    const w = e[3] * g.x + e[7] * y + e[11] * g.z + e[15]; if (w < 0 || Math.abs(e[0] * g.x + e[4] * y + e[8] * g.z + e[12]) > w || Math.abs(e[1] * g.x + e[5] * y + e[9] * g.z + e[13]) > w * 1.2) continue;
    const m = hyp(g.x - c.x, y - c.y, g.z - c.z), d = m / troops.loose, q = g.n / (1 + (m / 90) ** 2); if (v < .12) { still += q; continue; } /* 画の中で大きく見える隊ほど重く数える */ const h = g.role === 'kiba'; L.push([(h ? 9.6 * sc[4] : 4.1 * sc[0]) * .75 * ui.tempo * Math.max(1, d * d) / v, q]); all += q;
  }
  if (all < .35 * (all + still)) return Infinity; // 進む隊・逃げる隊が画の主役でなければ、時計は落とさない
  L.sort((a, b) => a[0] - b[0]); let s = 0; for (const [k, n] of L) if ((s += n) > all * .25) return k; return Infinity;
}
const clearance = () => camera.position.y - heightAt(camera.position.x, camera.position.z);
function groundAlong(o, d, max = 25000) {
  let t = 0, step = 0;
  for (let i = 0; i < 400 && t < max; i++) {
    const g = o.y + d.y * t - heightAt(o.x + d.x * t, o.z + d.z * t);
    if (g <= 0) { let a = t - step, b = t; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (o.y + d.y * m > heightAt(o.x + d.x * m, o.z + d.z * m)) a = m; else b = m; } return b; }
    if (d.y > 0 && o.y + d.y * t > 1000) return Infinity;
    step = Math.max(.15, Math.min(g * .45, 200)); t += step;
  }
  return Infinity;
}
// 注視点を視線上の地面へ付け直す。向きは変わらないので画面は動かない。
function anchorTarget() {
  camera.updateMatrixWorld(); camera.getWorldDirection(_fw);
  controls.target.copy(camera.position).addScaledVector(_fw, Math.max(1.2, Math.min(groundAlong(camera.position, _fw), Math.max(8, clearance() * 7))));
}
function shiftCamera(x, y, z) { for (const v of [camera.position, controls.target]) { v.x += x; v.y += y; v.z += z; } }
function keepAboveGround() { const d = CLEAR - clearance(); if (d > 0) shiftCamera(0, d, 0); }

let zoomLeft = 0; const zoomAt = new THREE.Vector2();
const onWheel = (e) => {
  e.preventDefault(); e.stopImmediatePropagation();
  if (fps) { fps.gain = THREE.MathUtils.clamp(fps.gain * (e.deltaY < 0 ? 1.2 : 1 / 1.2), .2, 12); fpsNote(); return; }
  if (tour) stopTour();
  takeCameraControl();
  const r = renderer.domElement.getBoundingClientRect(), px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 5 : 1);
  zoomAt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  if (Math.sign(px) === Math.sign(zoomLeft)) zoomLeft = 0;
  zoomLeft = THREE.MathUtils.clamp(zoomLeft - THREE.MathUtils.clamp(px, -240, 240) * .0021, -2.2, 2.2);
};
renderer.domElement.addEventListener('wheel', onWheel, { capture: true, passive: false });
// 部隊の名札の上でも、ホイールと「押したまま動かす」は地図の操作として扱う（動かさなければ名札のクリック）
{ const L = document.getElementById('labels'); let from = null;
  L.addEventListener('wheel', onWheel, { passive: false });
  L.addEventListener('pointerdown', (e) => { from = { id: e.pointerId, x: e.clientX, y: e.clientY, button: e.button, buttons: e.buttons }; });
  L.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerup', () => { from = null; }); addEventListener('pointercancel', () => { from = null; });
  addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id || Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) return;
    const f = from; from = null;
    renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: f.id, pointerType: e.pointerType, isPrimary: e.isPrimary, clientX: f.x, clientY: f.y, button: f.button, buttons: f.buttons, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey }));
  }); }
function zoomCamera(dt) {
  if (Math.abs(zoomLeft) < .002) { zoomLeft = 0; return; }
  const k = zoomLeft * (1 - Math.exp(-dt * 11)); zoomLeft -= k;
  camera.updateMatrixWorld(); _ray.set(zoomAt.x, zoomAt.y, .5).unproject(camera).sub(camera.position).normalize();
  const h = clearance(), d = groundAlong(camera.position, _ray), far = Math.max(12, h * 7); // 地平線や空の上では、高さに見合う幅で前後する
  let m = Math.min(d, far) * (1 - Math.exp(-k));
  if (k < 0) m = -Math.max(6, Math.min(d, far)) * (Math.exp(-k) - 1);
  if (k < 0 && camera.position.y - _ray.y * -m > 9000) m = 0;
  shiftCamera(_ray.x * m, _ray.y * m, _ray.z * m); keepAboveGround(); anchorTarget();
}
function moveCamera(dt) {
  if (fps || !movementKeys.size) return;
  const on = (...c) => Number(c.some((k) => movementKeys.has(k)));
  const forward = on('KeyW') - on('KeyS'), right = on('KeyD') - on('KeyA'), up = on('KeyE') - on('KeyQ');
  const turn = on('ArrowLeft') - on('ArrowRight'), tilt = on('ArrowUp') - on('ArrowDown');
  if (!forward && !right && !up && !turn && !tilt) return;
  fly = null;
  camera.updateMatrixWorld(); camera.getWorldDirection(_fw);
  const h = Math.max(clearance(), .8), fast = on('ShiftLeft', 'ShiftRight') ? 4 : 1, heading = Math.atan2(_fw.x, _fw.z), eye = camera.position;
  if (forward || right) {
    const step = THREE.MathUtils.clamp(h * 1.1, 5, 2200) * fast * dt / Math.hypot(forward, right), s = Math.sin(heading), c = Math.cos(heading);
    const dx = (forward * s - right * c) * step, dz = (forward * c + right * s) * step;
    shiftCamera(dx, heightAt(eye.x + dx, eye.z + dz) - heightAt(eye.x, eye.z), dz);
  }
  if (up) shiftCamera(0, h * (Math.exp(up * 1.3 * fast ** .5 * dt) - 1), 0);
  if (turn || tilt) { // その場で見回す
    const a = heading + turn * 1.1 * dt, p = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(_fw.y, -1, 1)) + tilt * .8 * dt, -1.5, .43);
    controls.target.copy(eye).add(_ray.set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)).multiplyScalar(10)); camera.lookAt(controls.target);
  }
  keepAboveGround(); anchorTarget();
}

// ───────── FPSカメラ ─────────
// マウスで見回し、WASDで水平移動、Q/Eで下降・上昇。低い所では地形の起伏に沿い、高い所では水平に飛ぶ。
let fps = null; const FPS_FOV = 62;
const vrBtn = document.getElementById('fpsBtn'), fpsHint = document.getElementById('fpsHint');
function fpsAim() { camera.updateMatrixWorld(); camera.getWorldDirection(_fw); fps.yaw = Math.atan2(_fw.x, _fw.z); fps.pitch = Math.asin(THREE.MathUtils.clamp(_fw.y, -1, 1)); }
function fpsNote() { fpsHint.textContent = `${fps.locked ? 'マウスで見回す' : 'ドラッグで見回す'}　WASD 移動　Q 下降・E 上昇　Shift 加速　ホイール 速さ ×${fps.gain.toFixed(1)}　V・Esc 終了`; }
function fpsLock() { // 拒否されたらドラッグでの見回しのまま使う
  try { const q = renderer.domElement.requestPointerLock?.(); q?.catch?.(() => {}); } catch {}
}
function startFps() {
  if (fps) return stopFps();
  if (tour) stopTour(); takeCameraControl(); zoomLeft = 0;
  fps = { yaw: 0, pitch: 0, gain: 1, locked: false, drag: null, v: new THREE.Vector3(), fov: camera.fov }; fpsAim();
  controls.enabled = false; document.body.classList.add('fps'); fpsHint.hidden = false; vrBtn.classList.add('on'); fpsNote(); fpsLock();
}
function stopFps() {
  if (!fps) return; const f = fps; fps = null; camera.fov = f.fov; camera.updateProjectionMatrix(); controls.enabled = true; lastTouch = performance.now();
  document.body.classList.remove('fps'); fpsHint.hidden = true; vrBtn.classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock();
  fly = null; anchorTarget();
}
function fpsLook(dx, dy) { const k = .0021; fps.yaw -= THREE.MathUtils.clamp(dx, -250, 250) * k; fps.pitch = THREE.MathUtils.clamp(fps.pitch - THREE.MathUtils.clamp(dy, -250, 250) * k, -1.55, 1.5); }
document.addEventListener('pointerlockchange', () => { if (!fps) return; const on = document.pointerLockElement === renderer.domElement; if (!on && fps.locked) return stopFps(); fps.locked = on; fpsNote(); });
addEventListener('mousemove', (e) => { if (fps?.locked) fpsLook(e.movementX, e.movementY); });
renderer.domElement.addEventListener('pointerdown', (e) => { if (fps && !fps.locked) { fps.drag = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') fpsLock(); } });
addEventListener('pointermove', (e) => { if (fps?.drag && !fps.locked) { fpsLook((e.clientX - fps.drag[0]) * 1.6, (e.clientY - fps.drag[1]) * 1.6); fps.drag = [e.clientX, e.clientY]; } });
addEventListener('pointerup', () => { if (fps) fps.drag = null; });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || editingControl(e.target)) return;
  if (e.code === 'KeyV') { e.preventDefault(); startFps(); } else if (e.code === 'Escape' && fps) stopFps();
});
vrBtn.onclick = () => { startFps(); vrBtn.blur(); };
function stepFps(dt) {
  if (!fps) return; lastTouch = performance.now();
  camera.fov += (FPS_FOV - camera.fov) * (1 - Math.exp(-dt * 7));
  if (fly) { fpsAim(); fps.v.set(0, 0, 0); return; }
  const on = (...c) => Number(c.some((k) => movementKeys.has(k))), eye = camera.position, h = Math.max(clearance(), 0);
  fps.yaw += (on('ArrowLeft') - on('ArrowRight')) * 1.4 * dt; fps.pitch = THREE.MathUtils.clamp(fps.pitch + (on('ArrowUp') - on('ArrowDown')) * dt, -1.55, 1.5);
  const f = on('KeyW') - on('KeyS'), q = on('KeyD') - on('KeyA'), up = on('KeyE') - on('KeyQ'), n = Math.hypot(f, q) || 1;
  const sp = THREE.MathUtils.clamp(5 + h * .7, 5, 900) * fps.gain * (on('ShiftLeft', 'ShiftRight') ? 4 : 1), s = Math.sin(fps.yaw), c = Math.cos(fps.yaw);
  _ray.set((f * s - q * c) / n * sp, up * sp * .7, (f * c + q * s) / n * sp); fps.v.lerp(_ray, 1 - Math.exp(-dt * 10));
  const dx = fps.v.x * dt, dz = fps.v.z * dt, follow = 1 - THREE.MathUtils.smoothstep(h, 40, 140);
  eye.y += fps.v.y * dt + (heightAt(eye.x + dx, eye.z + dz) - heightAt(eye.x, eye.z)) * follow; eye.x += dx; eye.z += dz;
  const d = CLEAR - clearance(); if (d > 0) { eye.y += d; if (fps.v.y < 0) fps.v.y = 0; }
  controls.target.set(Math.sin(fps.yaw) * Math.cos(fps.pitch), Math.sin(fps.pitch), Math.cos(fps.yaw) * Math.cos(fps.pitch)).multiplyScalar(30).add(eye); camera.lookAt(controls.target);
}
// 画面中央に見えている地点の手前へ、目の高さで降り立つ
function land() {
  if (tour) stopTour(); takeCameraControl(); zoomLeft = 0;
  camera.updateMatrixWorld(); camera.getWorldDirection(_fw);
  const d = Math.min(groundAlong(camera.position, _fw), 6000), g = camera.position.clone().addScaledVector(_fw, d), l = Math.hypot(_fw.x, _fw.z) || 1, x = _fw.x / l, z = _fw.z / l;
  const px = g.x - x * 14, pz = g.z - z * 14, tx = g.x + x * 6, tz = g.z + z * 6;
  flyCam(new THREE.Vector3(px, heightAt(px, pz) + 1.9, pz), new THREE.Vector3(tx, Math.max(heightAt(tx, tz) + 1.6, heightAt(px, pz) + 1.2), tz), 1.6);
}
document.getElementById('landBtn').onclick = land;
addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !editingControl(e.target)) land(); });
renderer.domElement.addEventListener('dblclick', (e) => {
  const rect = renderer.domElement.getBoundingClientRect();
  _ray.set((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2, .5).unproject(camera).sub(camera.position).normalize();
  const d = groundAlong(camera.position, _ray);
  if (!Number.isFinite(d)) return;
  takeCameraControl(); zoomLeft = 0;
  const hit = camera.position.clone().addScaledVector(_ray, d), offset = camera.position.clone().sub(controls.target);
  offset.setLength(Math.max(4, d * .4)); const p = offset.add(hit); p.y = Math.max(p.y, heightAt(p.x, p.z) + 1.7);
  flyCam(p, hit, 0.65);
});
function flyCam(p1, t1, dur = 2.2, arc = null) {
  fly?.path?.stop?.(); const a = camera.position.distanceTo(controls.target), b = p1.distanceTo(t1);
  if (!arc && !pv && !cine && Math.max(a, b) > 160 && Math.max(a, b) / Math.max(1, Math.min(a, b)) > 5) { const z = zoomPath(camera.position.clone(), controls.target.clone(), p1, t1), f0 = camera.fov; fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, k: 0, dur: Math.max(dur, 2.6), arc: null, path: { step(k) { z(k, camera.position, controls.target); if (f0 !== BASE_FOV && !hot && !fovBack) { camera.fov = THREE.MathUtils.lerp(f0, BASE_FOV, sm(k)); camera.updateProjectionMatrix(); } } } }; return; }
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, k: 0, dur, arc }; }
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
  camp: () => closeOn('ishida', [-24, 5, 17], [4, 1.5, 0], true),
  line: () => closeOn('fukushima', [-9, 3.4, 5], [16, 2.2, -1]),
};
// ───────── 話す武将への切り返し ─────────
function leadOf(id) { return troops.leads.find((l) => l.u.id === id) ?? troops.leads.find((l) => l.u.id.startsWith(id + '_hq')); }
let leadSide = 1;
// who＝話している人。よその陣を訪ねている大将はその姿に替え、使者や家臣の台詞では、聞いている大将を身振りなしで映す
function undress() { for (const l of troops.leads) troops.wear(l); }
function dress(l, talk) { const w = talk.leadWho; undress(); if (w && !SUPPORTING_SPEAKERS[w]) troops.wear(l, w); }
function leadShot(id, talk, dive = 0, who = null) {
  const l = leadOf(id); if (!l || !l.x || !(l.vis > .5) || followingRetreat() || draggingMap || movementKeys.size) return false; leadSide = -leadSide; talk.leadWho = who; if (dive <= 0) dress(l, talk);
  if (pv) return leadPv(l, id, talk);
  const y0 = l.u.march.look[1], S = state.scale, sun = U.uSunDir.value, sl = Math.hypot(sun.x, sun.z) || 1, trees = world.treeObstacles.filter((t) => Math.abs(t.x - l.x) < 24 && Math.abs(t.z - l.z) < 24), at = new THREE.Vector3(l.x + Math.sin(y0) * .3, heightAt(l.x, l.z) + 2.40 * S, l.z + Math.cos(y0) * .3), seed = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) + leadN++ * 5; let best = null;
  // 正面すぎず横すぎない角度、日が横から当たる側、木と陣幕に遮られない所を選ぶ
  const cross = (ax, az, bx, bz, [cx, cz, dx, dz]) => { const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return o(ax, az, bx, bz, cx, cz) * o(ax, az, bx, bz, dx, dz) < 0 && o(cx, cz, dx, dz, ax, az) * o(cx, cz, dx, dz, bx, bz) < 0; };
  for (const o of [.30, .48, .66, .86, 1.08]) for (const sd of [leadSide, -leadSide]) for (const D of [4.7 * S, 3.9 * S, 5.6 * S]) { const y = y0 + sd * o, sy = Math.sin(y), cy = Math.cos(y), X = l.x + sy * D, Z = l.z + cy * D, li = (sy * sun.x + cy * sun.z) / sl; let c = Math.abs(o - .55) * .9 + (sd === leadSide ? 0 : .35) + Math.abs(D / S - 4.7) * .15 + .9 * Math.max(0, -li - .35) + .35 * Math.max(0, li - .75);
    for (const t of trees) { const ex = t.x - l.x, ez = t.z - l.z, a = Math.max(0, Math.min(D + 2.5, ex * sy + ez * cy)), q = Math.hypot(ex - sy * a, ez - cy * a); if (Math.hypot(ex, ez) < 5.6 || q < 2.6) continue; if (q < t.r + .3) c += 1.6; const b = -(ex * sy + ez * cy), r = Math.abs(ex * cy - ez * sy); if (b > 0 && b < 14 && r < t.r + .9) c += .5; }
    for (const w of troops.curtains ?? []) { if (cross(l.x, l.z, X + sy, Z + cy, w)) c += 9; const ux = w[2] - w[0], uz = w[3] - w[1], n = ux * ux + uz * uz || 1, k = Math.max(0, Math.min(1, ((X - w[0]) * ux + (Z - w[1]) * uz) / n)); if (Math.hypot(X - w[0] - ux * k, Z - w[1] - uz * k) < 2.2) c += 3; }
    c += Math.max(0, heightAt(X, Z) + 1 - at.y) * 3; if (!best || c < best.c) best = { c, X, Z, D, y, sd }; }
  // 寄り方は人と場面で変える：まっすぐ寄る／横へ回り込む／低くから見上げて寄る
  const { D, y, sd } = best, kind = seed % 3, end = kind === 0 ? [y, D * .74] : kind === 1 ? [y - sd * .30, D * .86] : [y + sd * .10, D * .78], h0 = kind === 2 ? -1.05 * S : -.12 * S, h1 = kind === 2 ? -.45 * S : -.06 * S, P = (w, d, h) => { const x = l.x + Math.sin(w) * d, z = l.z + Math.cos(w) * d; return new THREE.Vector3(x, Math.max(heightAt(x, z) + 1.15, at.y + h), z); }, p0 = P(y, D, h0), p1 = P(...end, h1), look = (w, k) => at.clone().add(new THREE.Vector3(Math.cos(w), 0, -Math.sin(w)).multiplyScalar(-sd * k * S)), f = kind === 1 ? 33 : 30; // 顔の向く側に余白をとる
  if (dive > 0) { diveTo(l, id, talk, p0, look(y, .30), p1, look(end[0], .24), f, at, dive); return true; }
  SHARED.shotSubject.value.set(l.x, l.z, 1.95); world.veil.value.set(at.x, at.y, at.z, 1); // 1.95 は本編の寄りの印（旗持ちと馬印も払う）
  for (const q of talks) if (q !== talk && q.lead) { q.end = 0; for (const o of q.items) o.el.hidden = true; } // 前の寄りの台詞は、切り返した所で下げる
  document.body.classList.add('closetalk'); troops.fresh = 1; closeTalk = talk; talk.lead = id; const t0 = look(y, .30), t1 = look(end[0], .24); camera.position.copy(p0); controls.target.copy(t0); camera.lookAt(t0); eng.fresh = 1; eng.focus = p0.distanceTo(at); if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  settleLead(l, id, talk, p1, t1); return true;
}
// 寄りの間の仕草と、ゆっくりした動き
function settleLead(l, id, talk, p1, t1) {
  lampOn(l, camera.position);
  const said = (talk.items ?? []).filter((q) => talk.leadWho ? q.who === talk.leadWho : q.unit === id).map((q) => q.el?.textContent ?? '').join(''); troops.agents.actor = SUPPORTING_SPEAKERS[talk.leadWho] ? { l, seq: [] } : { l, seq: /かか|進め|討て|撃て|放て|攻め|続け|押し|突|行け|駆け|退け|守れ|下知|！/.test(said) ? ['hSai', 'hTalk'] : ['hTalk', 'hTalk'] };
  flyCam(p1, t1, 9); fly.lead = { l, x: l.x, z: l.z, y: heightAt(l.x, l.z) }; leadCam = { l, x: l.x, z: l.z, y: heightAt(l.x, l.z), w: l.u.march.look[1] };
}
// 遠近は掛け算でそろえて動かす。遠くでは大きく、近くでは静かに寄るので、位置関係を見失わない。rise は途中で舞い上がる高さ
function zoomPath(p0, t0, p1, t1, rise = 0) {
  const pol = (p, t) => { const v = new THREE.Vector3().subVectors(p, t), L = Math.max(.5, v.length()); return { L, l: Math.log(L), a: Math.atan2(v.x, v.z), e: Math.asin(THREE.MathUtils.clamp(v.y / L, -1, 1)) }; }, A = pol(p0, t0), B = pol(p1, t1), da = shortTurn(B.a - A.a), top = rise ? Math.log(rise) : 0, back = B.L > A.L, c = new THREE.Vector3(), up = .62;
  return (k, p, t) => { let l, e, w; if (rise) { const u = sm(k / .46), d = sm((k - .44) / .56); l = A.l + (top - A.l) * u + (B.l - top) * d; e = A.e + (up - A.e) * u + (B.e - up) * d; w = sm((k - .10) / .66); } else { const s = sm(k); l = A.l + (B.l - A.l) * s; e = A.e + (B.e - A.e) * (back ? Math.min(1, s * 1.6) : s ** 1.7); w = back ? sm((k - .22) / .78) : sm(k * 1.3); }
    const a = A.a + da * sm(k), L = Math.exp(l); c.lerpVectors(t0, t1, w); t.copy(c); p.set(c.x + Math.sin(a) * Math.cos(e) * L, c.y + Math.sin(e) * L, c.z + Math.cos(a) * Math.cos(e) * L); const g = heightAt(p.x, p.z) + Math.min(1.15 + L * .03, 9); if (p.y < g) p.y = g; return L; };
}
function diveTo(l, id, talk, p0, t0, p1, t1, f, at, dur) {
  const from = camera.position.clone(), aim = controls.target.clone(), far = Math.hypot(from.x - l.x, from.z - l.z), rise = closeTalk || camera.position.distanceTo(aim) < 120 ? THREE.MathUtils.clamp(far * .95, 260, 2600) : 0, ox = l.x, oz = l.z, fov = camera.fov; if (closeTalk) { clearLeadShot(); document.body.classList.remove('closetalk'); } nextLead = id; dress(l, talk); lampOn(l, p0);
  const step = zoomPath(from, aim, p0, t0, rise); let near = false;
  fly = { p0: from, t0: aim, p1: p0, t1: t0, k: 0, dur, path: { lead: true, step(k) { const L = step(k, camera.position, controls.target), dx = (l.x - ox) * k, dz = (l.z - oz) * k; camera.position.x += dx; camera.position.z += dz; controls.target.x += dx; controls.target.z += dz; camera.fov = THREE.MathUtils.lerp(fov, f, sm(k)); camera.updateProjectionMatrix(); eng.focus = L;
    if (!near && L < 90 && k > .4) { near = true; document.body.classList.add('closetalk'); for (const q of talks) if (q !== talk && q.lead) { q.end = 0; for (const o of q.items) o.el.hidden = true; } } if (near) { SHARED.shotSubject.value.set(l.x, l.z, 1.95); world.veil.value.set(l.x, controls.target.y, l.z, 1); } },
    done() { const d = new THREE.Vector3(l.x - ox, 0, l.z - oz); nextLead = null; document.body.classList.add('closetalk'); closeTalk = talk; talk.lead = id; SHARED.shotSubject.value.set(l.x, l.z, 1.95); world.veil.value.set(l.x, at.y, l.z, 1); settleLead(l, id, talk, p1.add(d), t1.add(d)); },
    stop() { nextLead = null; if (closeTalk) return; clearLeadShot(); document.body.classList.remove('closetalk'); if (!hot && !cine && !fps && !pv) { camera.fov = BASE_FOV; camera.updateProjectionMatrix(); } } } };
}
// 予告編の人物紹介は、決まった構図のまま撮る
function leadPv(l, id, talk) {
  const y0 = l.u.march.look[1], S = state.scale, sun = U.uSunDir.value, trees = world.treeObstacles.filter((t) => Math.abs(t.x - l.x) < 24 && Math.abs(t.z - l.z) < 24), at = new THREE.Vector3(l.x + Math.sin(y0) * .3, heightAt(l.x, l.z) + 2.45 * S, l.z + Math.cos(y0) * .3); let best = null;
  for (const o of [.45, .62, .80]) for (const sd of [leadSide, -leadSide]) { const y = y0 + sd * o, D = 4.5 * S, X = l.x + Math.sin(y) * D, Z = l.z + Math.cos(y) * D; let c = o * .5 + (sd === leadSide ? 0 : .35) - .7 * (Math.sin(y) * sun.x + Math.cos(y) * sun.z); for (const t of trees) { const ex = t.x - l.x, ez = t.z - l.z, a = Math.max(0, Math.min(D + 2, ex * Math.sin(y) + ez * Math.cos(y))), q = Math.hypot(ex - Math.sin(y) * a, ez - Math.cos(y) * a); if (q < t.r + .6) c += 4; } c += Math.max(0, heightAt(X, Z) + 1 - at.y) * 3; if (!best || c < best.c) best = { c, X, Z }; }
  const { X, Z } = best, g = Math.max(heightAt(X, Z) + 1.2, at.y - .10 * S); SHARED.shotSubject.value.set(l.x, l.z, 1.9); world.veil.value.set(at.x, at.y, at.z, 1);
  if (!closeTalk) { document.body.classList.add('closetalk'); troops.fresh = 1; } closeTalk = talk; talk.lead = id; camera.position.set(X, g, Z); controls.target.copy(at); camera.lookAt(at); eng.fresh = 1; eng.focus = camera.position.distanceTo(at); if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); }
  flyCam(new THREE.Vector3(X, g, Z).lerp(at, .24), at.clone(), 9); return true;
}
let leadN = 0, leadCam = null;
// 寄りの間、動く武将にカメラと補助光が付いていく
// 寄りの武将に当てる柔らかい光。人が豆粒ほどの距離（180m）から当て始め、90m より内側では強さを変えない。離れる時も同じ距離で消えるので、点いた所も消えた所も見えない
let lamp = null;
function lampOn(l, eye) { if (lamp?.l === l) { lamp.next = null; return; } const D = U.uSunDir.value, vx = eye.x - l.x, vz = eye.z - l.z, b = -(vx * D.x + vz * D.z) / (Math.hypot(vx, vz) * Math.hypot(D.x, D.z) || 1), n = { l, w: .34 + .34 * Math.max(0, b), ox: vx, oy: eye.y + 2.2 - heightAt(l.x, l.z), oz: vz }; if (lamp && camera.position.distanceTo(eye) > 4 && lamp.k > .02) lamp.next = n; else lamp = n; }
function lampStep(dt) {
  const f = U.uFill.value; if (pv || cine || (lamp && !lamp.l.x)) lamp = null; if (!lamp) { f.w = 0; return; }
  const near = (q) => { const p = camera.position, g = heightAt(q.l.x, q.l.z); return Math.hypot(p.x - q.l.x, p.y - g, p.z - q.l.z); }; let d = near(lamp); if (lamp.next && (d > 170 || near(lamp.next) < d)) { lamp = lamp.next; d = near(lamp); }
  const { l } = lamp, g = heightAt(l.x, l.z); lamp.k = 1 - THREE.MathUtils.smoothstep(d, 90, 180); if (lamp.k <= 0 && !lamp.next && !fly?.path?.lead && !closeTalk) { lamp = null; f.w = 0; return; }
  if (closeTalk && leadCam?.l === l) { const s = 1 - Math.exp(-dt * .6), p = camera.position; lamp.ox += (p.x - l.x - lamp.ox) * s; lamp.oy += (p.y + 2.2 - g - lamp.oy) * s; lamp.oz += (p.z - l.z - lamp.oz) * s; } // 回り込む時は、光もゆっくり付いていく
  f.set(l.x, g + 2.1 * state.scale, l.z, lamp.w * lamp.k); U.uFillAt.value.set(l.x + lamp.ox, g + lamp.oy, l.z + lamp.oz);
}
function followLead(dt = 1 / 60) { const c = leadCam; if (!c || !closeTalk) return; const { l } = c, g = heightAt(l.x, l.z), dx = l.x - c.x, dz = l.z - c.z, g0 = c.g ?? g, sv = (g - g0) / Math.max(dt, .001) / 5, dy = g - sv + (c.y - g0 + sv) * Math.exp(-dt * 5) - c.y; c.g = g; if (dx || dz || Math.abs(dy) > 1e-4) { for (const v of fly?.lead ? [fly.p0, fly.p1, fly.t0, fly.t1, camera.position, controls.target] : [camera.position, controls.target]) { v.x += dx; v.z += dz; v.y += dy; } c.x = l.x; c.z = l.z; c.y += dy; SHARED.shotSubject.value.set(l.x, l.z, SHARED.shotSubject.value.z || 1.9); world.veil.value.set(l.x, controls.target.y, l.z, 1); }
  // 武将が向きを変えたら、顔の側に残るようにゆっくり回り込む
  if (c.w != null) { const e = Math.atan2(Math.sin(l.u.march.look[1] - c.w), Math.cos(l.u.march.look[1] - c.w)), v = (c.v ?? 0) + (Math.max(-.9, Math.min(.9, e * 1.3)) - (c.v ?? 0)) * Math.min(1, dt * 2.5), k = v * dt; c.v = v; if (Math.abs(k) > 1e-5) { c.w += k; const s = Math.sin(k), q = Math.cos(k); for (const p of fly?.lead ? [fly.p0, fly.p1, fly.t0, fly.t1, camera.position, controls.target] : [camera.position, controls.target]) { const x = p.x - l.x, z = p.z - l.z; p.x = l.x + x * q + z * s; p.z = l.z - x * s + z * q; } camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 1.1); } }
}
function clearLeadShot() { undress(); closeTalk = null; leadCam = null; troops.agents.actor = null; SHARED.shotSubject.value.z = 0; world.veil.value.w = 0; }
function endLeadShot(talk) {
  clearLeadShot(); document.body.classList.remove('closetalk'); if (hot || cine || fps) return; if (!play.autoCam || manualCamera) { camera.fov = BASE_FOV; camera.updateProjectionMatrix(); return; }
  fly = null; const e = talk.event; if (cameraScene?.event === e && activeScene) focusEvent(evInfo(e), e); if (!fly && talk.lead) focusUnits([talk.lead], 700); if (!fly) { camera.fov = BASE_FOV; camera.updateProjectionMatrix(); camera.position.y += 260; camera.position.z += 260; controls.update(); }
}
const BASE_FOV = camera.fov;
// 隊の中の一組（または本陣）を基準に、前後・高さ・左右で近づく
function closeOn(id, back, look, hq) { const u = SIM.byId[id], l = hq && troops.leads.find((q) => q.u === u), g = l ? { x: l.x, z: l.z, yaw: u.march.look[1] } : (u.cohorts ?? u.parts.flatMap((p) => p.cohorts)).filter((c) => c.n).sort((a, b) => (b.phase === 'contact') - (a.phase === 'contact'))[0]; if (!g) return; const f = [Math.sin(g.yaw), Math.cos(g.yaw)], at = ([a, h, b]) => { const x = g.x + f[0] * a + f[1] * b, z = g.z + f[1] * a - f[0] * b; return new THREE.Vector3(x, heightAt(x, z) + h, z); }; flyCam(at(back), at(look)); }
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
    const card = cardBox(), above = innerWidth > 900 ? card.bottom : detailTop;
    const below = innerWidth <= 900 && cardUp() ? card.top : $('timeline').getBoundingClientRect().top;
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
// 秀家の台詞の後は、崩れが前の備から次の備へ移っていくのを、説明を出したまま引いて見せる
let veilUntil = 0;
const COLLAPSE = { sec: 20, rate: 5 };
function watchCollapse(e) {
  const army = SIM.byId.ukita, left = army.parts.filter(p => p.followAt > SIM.t && !isBroken(p));
  if (!left.length || !activeScene || cameraScene?.event !== e || !play.autoCam || manualCamera || draggingMap || movementKeys.size) return false;
  activeScene.collapse = COLLAPSE.rate; activeScene.trimmed = true;
  activeScene.readyAt = activeScene.paceUntil = performance.now() + COLLAPSE.sec * 1000;
  cameraScene.shot = 'collapse'; cameraScene.guide = null;
  frameCollapse(army); return true;
}
// 残っている備の手前、低めの空から、奥の備の崩れと追う東軍を見る。画はゆっくり引いていく
function frameCollapse(army) {
  const pair = ['middle', 'rear'].map(k => SIM.byId['ukita_' + k]).filter(p => p && p.status !== 'gone'), pick = pair.length ? pair : army.parts;
  const cx = pick.reduce((s, p) => s + p.x, 0) / pick.length, cz = pick.reduce((s, p) => s + p.z, 0) / pick.length;
  const at = (dx, h, dz) => new THREE.Vector3(cx + dx, heightAt(cx + dx, cz + dz) + h, cz + dz);
  const c = cameraScene.collapse = { p0: at(-168, 58, 84), t0: at(14, 2, -26), p1: at(-160, 84, 158), t1: at(4, 2, -34), from: performance.now() + 2200, until: activeScene.readyAt };
  flyCam(c.p0, c.t0, 2.2);
  world.veil.value.w = 1; impactVeil = true; veilUntil = performance.now() + 1100; // 引き始めも、手前の木と旗竿を除いたままにする
}
function driftCollapse() {
  const c = cameraScene.collapse, k = THREE.MathUtils.smootherstep(performance.now(), c.from, c.until + 2500);
  camera.position.lerpVectors(c.p0, c.p1, k); controls.target.lerpVectors(c.t0, c.t1, k);
  // 崩れ始めた備と、まだ踏みとどまる備を示す
  const parts = ['ukita_middle', 'ukita_rear'].map(id => SIM.byId[id]).filter(p => p?.followAt), next = parts.find(p => !isBroken(p)), last = parts.filter(isBroken).at(-1), mid = p => p && (Cohorts.center(p) ?? p);
  cameraScene.guide = { front: mid(last), exit: mid(next) };
  $('front-guide').textContent = '崩れ始めた備'; $('exit-guide').textContent = 'まだ踏みとどまる備';
}
function updateSouthernShot() {
  if (!cameraScene || !play.autoCam || manualCamera || draggingMap || movementKeys.size || fly) return;
  if (cameraScene.collapse && activeScene) driftCollapse();
  else if (cameraScene.shot === 'rout' && activeScene && cameraScene.routAt) {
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
let sasaoWatch = 0, impactVeil = false;
// 小早川が寝返ってから大谷隊が崩れるまでは、合間も大谷の戦線を見せる。笹尾山へ飛ぶと、話の続きが分からなくなる
const otaniFight = () => !!SIM.flags.betrayT && !isBroken(SIM.byId.otani) && !isBroken(SIM.byId.kobayakawa);
function otaniWatchFrame() {
  const { otani, kobayakawa } = SIM.byId, K = Cohorts.center(kobayakawa) ?? kobayakawa, d = Math.hypot(K.x - otani.x, K.z - otani.z) || 1, ax = (K.x - otani.x) / d, az = (K.z - otani.z) / d;
  // 大谷の陣の脇から、松尾山を下りてくる小早川勢を斜め前に見る
  const frame = fieldFrame(new THREE.Vector3(-.75 * az - .65 * ax, .60, .75 * ax - .65 * az).normalize()), near = (u, o, n) => u.cohorts.filter((g) => g.n && g.role !== 'nimotsu').sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z)).slice(0, n);
  for (const g of [...near(otani, K, 6), ...near(kobayakawa, otani, 8)]) frame.add(g.x, g.z, 6);
  return frame.fit(230, 0.55, 24);
}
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
    !movementKeys.size && !trackingRetreat && (otaniFight() || SIM.fired.has('rule:ishida_flank')) && !SIM.result &&
    !isBroken(SIM.byId.ishida), side = otaniFight() ? 1 : 2;
  if (!idle) { if (activeScene) sasaoWatch = false; return; }
  if (fly) return;
  const shot = side === 1 ? otaniWatchFrame() : sasaoWatchFrame();
  if (!shot) return;
  if (sasaoWatch !== side) {
    // 出来事の後に残った視点から、ゆっくり笹尾山の包囲へ移る。
    flyCam(shot.position, shot.target, 3.2);
    sasaoWatch = side;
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
    el.hidden = Math.abs(tmp.x) > 1 || Math.abs(tmp.y) > 1 || RZ.out(camera, tmp.z);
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

  const card = cardBox();
  const left = $('log').getBoundingClientRect().right;
  const rightEdge = $('panel').getBoundingClientRect().left || innerWidth;
  const top = innerWidth > 900 ? card.bottom : 0;
  const bottom = innerWidth > 900 || !cardUp() ? $('timeline').getBoundingClientRect().top : card.top;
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
  else if (info.focus) { const who = LINES[e.id]?.[0]?.[0], u = who && (PERSON_UNIT[who] ?? who), lead = !cardEl.hidden && u && canLead(u); focusUnits(lead && !info.focus.includes(u) ? [...info.focus, u] : info.focus, lead ? 1050 : 600, .56); }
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
    tag.hidden = Math.abs(tmp.x) > 1 || Math.abs(tmp.y) > 1 || RZ.out(camera, tmp.z);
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
  const wide = innerWidth > 900, widthCSS = log.width || (wide ? 250 : Math.min(200, innerWidth * .5));
  const top = (log.width ? log.bottom : $('title').getBoundingClientRect().bottom) + 8;
  const bottom = top + widthCSS * detailCanvas.height / detailCanvas.width;
  const limit = !wide && cardUp() ? cardBox().top : $('timeline').getBoundingClientRect().top;
  if (widthCSS < 90 || bottom + (wide ? 8 : 145) > limit) {
    detailView.hidden = true;
    return;
  }
  if (!wide) detailTop = bottom + 8;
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
  const width = detailCanvas.width, height = detailCanvas.height;
  eng.renderInset(detailCamera, width, height);
  detailCtx.drawImage(renderer.domElement, 0, renderer.domElement.height-height, width, height, 0, 0, width, height);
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
    const root = new THREE.Group(), sp = world.sp, W1 = '#ffffff', b = (w,h,d) => new THREE.BoxGeometry(w,h,d), o = (w,h,d) => new THREE.SphereGeometry(1,14,10).scale(w,h,d);
    const hp = [sp(o(.33,.36,.95),'#5e3a24',0,1.22,0), sp(o(.24,.44,.30),'#643e27',0,1.62,.68,{rx:.45}), sp(o(.15,.24,.36),'#5e3a24',0,1.98,1.05,{rx:.34}), sp(o(.10,.12,.20),'#2d1d14',0,1.82,1.32), sp(b(.62,.08,.70),'#8a2a1c',0,1.58,-.05), sp(o(.07,.42,.09),'#120d0a',0,.92,-1.02,{rx:.25})];
    for (const x of [-1,1]) { for (const z of [.62,-.66]) hp.push(sp(new THREE.CylinderGeometry(.075,.04,1.05,8),'#4a2d1c',x*.16,.52,z)); hp.push(sp(new THREE.ConeGeometry(.045,.18,6),'#4a2d1c',x*.08,2.25,.95)); }
    const rp = [sp(new THREE.CylinderGeometry(.19,.24,.56,12),W1,0,2.05,.05,{arm:1}), sp(o(.105,.13,.115),'#b98a63',0,2.46,.06), sp(o(.17,.13,.18),W1,0,2.56,.04,{arm:1}), sp(new THREE.CylinderGeometry(.18,.25,.16,14,1,true),W1,0,2.46,.02,{arm:1}), sp(b(.34,.05,.02),'#d9a53a',0,2.72,.2)];
    for (const x of [-1,1]) rp.push(sp(b(.09,.34,.30),W1,x*.29,2.08,.05,{arm:1,rz:x*.15}), sp(new THREE.CylinderGeometry(.055,.045,.42,8),'#26262c',x*.30,1.90,.22,{rx:-.95}), sp(new THREE.CylinderGeometry(.10,.06,.62,8),'#3b3a44',x*.33,1.52,.10,{rz:x*.15}));
    const parts = { horse: mergeGeometries(hp), rider: mergeGeometries(rp) }, material = world.staticMat;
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
  SHARED.shotSubject.value.set(px,pz,2.8*scale); world.veil.value.set(px,heightAt(px,pz)+2,pz,1); impactVeil = true; // 手前の木は、この間だけ除く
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
  if (impactVeil && !(performance.now() < veilUntil) && !(activeScene?.retreatLead > 0 && cameraScene?.event?.impact)) { impactVeil = false; if (!closeTalk) world.veil.value.w = 0; }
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
    const q = troops.leads.find((l) => l.u === unit), [flagX, flagZ] = q?.fx !== undefined ? [q.fx, q.fz] : marchPosition(unit.march, ...anchorL, a);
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
  const mist = play.weather === 'mist' ? 1 : play.weather !== 'auto' ? 0 : 1 - THREE.MathUtils.smoothstep(t / 3600, 7.9, 9.4);
  const h = t / 3600;
  const az = THREE.MathUtils.degToRad(95 + (h - 7) / 10 * 160);
  const el = THREE.MathUtils.degToRad(Math.max(3, 42 - Math.abs(h - 11.8) * 7.5));
  const D = U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const am = 1 - THREE.MathUtils.smoothstep(h, 7.5, 10.5), pm = pv || cine ? THREE.MathUtils.smoothstep(h, 14.5, 17) : THREE.MathUtils.smoothstep(h, 12.8, 16.6); // 昼を過ぎると、日は少しずつ傾いた色になる
  U.uFogP.value.set((dens / FOG.haze) * (.000019 + .000032 * am + .000026 * pm) + mist * .00004, mist * .0085, 19 + mist * 6, 420 + pm * 200);
  { const k = pv ? 0 : THREE.MathUtils.smoothstep(h, 11.6, 13.6); U.uCloud.value.set(.47 + .10 * am + (pv ? .05 * pm : -.08 * THREE.MathUtils.smoothstep(h, 12.4, 14.2)) - .03 * k, 1, t / 60, k); } { const h = clearance(); U.uCNear.value.x = pv ? 0 : .55 * (1 - THREE.MathUtils.smoothstep(h, 12, 90)); } eng.haze = 1 + am * .9 + pm * 1.3; eng.p.final.u.uWarm.value = .35 + .4 * am + .8 * pm;
  U.uWet.value = play.weather === 'clear' ? .25 : 1 - .72 * THREE.MathUtils.smoothstep(h, 8, 13); eng.fire = Math.max(1 - THREE.MathUtils.smoothstep(h, 7.6, 10), pm);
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
  $('startBtn').onclick = () => setMode('drama', true); $('mDrama').onclick = () => setMode('drama', true); $('mFree').onclick = () => setMode('free', true); $('mHot').onclick = () => setMode('hot'); markMode();
  $('zukanBtn').onclick = $('zukanStart').onclick = () => zukan.open();
  // 触らない間は、時刻と出来事の並びだけを残して消える
  let quiet = 0; const wakeUi = () => { document.body.classList.remove('ui-off'); clearTimeout(quiet); quiet = setTimeout(function hush() { if (play.playing && $('start').hidden && !/panel-open|log-open/.test(document.body.className) && !document.querySelector('#timeline :is(button, select):focus-visible')) document.body.classList.add('ui-off'); else quiet = setTimeout(hush, 1500); }, 3500); };
  for (const k of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(k, wakeUi, { passive: true }); wakeUi();
  const openLog = (on) => { document.body.classList.toggle('log-open', on); $('logBtn').setAttribute('aria-expanded', on); }; $('logBtn').onclick = () => openLog(!document.body.classList.contains('log-open'));
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#log, #logBtn')) openLog(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape') openLog(false); });
  const settle = () => { if (document.body.classList.contains('panel-open')) $('panelToggle').click(); if (hot) leaveHot(true); clearTalks(); closeCard(); };
  $('homeBtn').onclick = () => { settle(); leaveEnding('title'); };
  $('cgBtn').onclick = () => { $('panelToggle').click(); openCgGuide(); };
  $('cgStart').onclick = () => openCgGuide();
  $('speed').onchange = (e) => { for (const opt of e.target.options) opt.removeAttribute('label'); play.speed = +e.target.value; };
  $('seek').oninput = (e) => { $('clock').textContent = hhmm(+e.target.value); };
  $('seek').onchange = (e) => { jump(+e.target.value); };
  $('back10').onclick = () => jump((jumpTo?.t ?? play.gameT) - 600); $('fwd10').onclick = () => jump((jumpTo?.t ?? play.gameT) + 600);
  $('prevEv').onclick = () => jumpEvent(-1); $('nextEv').onclick = () => jumpEvent(1);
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
  $('ifRun').onclick = async () => {
    box.querySelectorAll('select').forEach((s) => { play.opts[s.dataset.opt] = s.value; });
    if (ending) { await leaveEnding('again'); buildMarkers(); return; }
    $('summary').hidden = true;
    seek(T_START); buildMarkers(); setPlaying(true);
  };
}
// 武将図鑑：開くと再生を止める
const zukan = initZukan({
  units: UNITS,
  onOpen: () => { if (play.playing) togglePlay(); },
  onClose: () => { if (ending?.shown) { $('summary').classList.add('read'); ending.idle = 0; } }, // 見終えたら「タイトルへ戻る」をはっきり出す
  onHome: () => leaveEnding('title'),
});
function syncPlayButton() {
  $('playBtn').textContent = play.playing ? '❚❚' : '▶';
}
function setPlaying(v) { play.playing = v; syncPlayButton(); $('start').hidden = true; }
function togglePlay() { setPlaying(!play.playing); }
// 先に最後まで計算して、年表に主な出来事の印をつける
let markerJob = 0;
let forecast;
// 次の出来事に間に合わない時だけ、二人目からの台詞の間と余韻を一度だけ詰める。上の説明を読む時間（scene.readBy まで）と、最初の台詞までの間は削らない
function trimSceneReading(scene, talk, now, shortage) {
  const spare = scene.readyAt - Math.max(now, scene.readBy);
  if (scene.trimmed || shortage <= 0 || !talk || !(spare > 0) || !Number.isFinite(spare) || scene.info.cine || scene.info.lineTrimMs) return;
  scene.trimmed = true; shortage = Math.min(shortage, spare);
  const at = Math.max(now - talk.start, talk.items[0].t0), last = talk.items.at(-1);
  const tailCut = Math.min(shortage, Math.max(0, talk.fadeAt - talk.start - Math.max(at, last.t1)) * 0.7);
  const unread = Math.max(0, last.t1 - at), lineCut = Math.min(shortage - tailCut, unread * 0.18), fraction = unread > 0 ? lineCut / unread : 0, cut = tailCut + lineCut;
  for (const item of talk.items) { item.t0 -= Math.max(0, item.t0 - at) * fraction; item.t1 -= Math.max(0, item.t1 - at) * fraction; }
  talk.fadeAt -= cut; talk.end -= cut; scene.readyAt -= cut; scene.paceUntil -= cut;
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
  if (activeScene.collapse) return Math.min(requested, from + elapsed * activeScene.collapse); // 崩れが伝わる様子を、走る人の速さで見せる
  if (openingOrder.includes(activeScene.info === EVENTS.intro || activeScene.info === EVENTS.intro_night ? 'intro' : '') && !openingSkipped) return Math.min(requested, SIM.t); // 開戦前の説明だけは、時を止めて読む
  const next = forecast.log.find(e => {
    if (e.t <= activeScene.eventTime || pendingCards.some((q) => q.e.id === e.id && q.e.t === e.t)) return false;
    const info = evInfo(e);
    return info && !info.brief;
  });
  // 号令を待つ間・次の札が控えている間・専用の場面へ入る前も、ゆっくり動かし続ける。止まった兵を見せない
  if (cutWait || (talk && !talk.items[0].shown && (activeScene.info.shot === 'descent' || ['nukegake','fukushima_first','kobaya_west'].includes(talk.event.id))) ||
      (pendingCards.length && !campReplyReleasesClock())) return Math.min(requested, from + elapsed * (talk && !talk.items[0].shown && !pendingCards.length ? 1 : 6), next ? Math.max(SIM.t, next.t - SIM_DT) : Infinity);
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
    m.title = `${hhmm(e.t)} ${info.mark ?? info.title}`;
    m.className = 'tag-' + info.tag;
    m.onclick = async () => { if (await seek(Math.max(T_START, e.t - 40))) setPlaying(true); };
    box.appendChild(m);
  }
}

// ───────────────── ループ ─────────────────
let frames = 0, fpsT = 0;
// 一コマの進み。画面の更新時刻から取り、短い揺れはならす。ならした分の差は owed に貯めて少しずつ返すので、時計は遅れも進みもしない
let rafAt = 0, frameAvg = 0, owed = 0;
function frameTime(ts) {
  const raw = rafAt && ts > rafAt ? (ts - rafAt) / 1000 : 0; if (ts > 0) rafAt = ts;
  if (!raw || raw > .2 || !frameAvg) { frameAvg = Math.min(raw || 1 / 60, .05); owed = 0; return raw || 1 / 60; } // 止まっていた後は、そのまま受ける
  frameAvg += (raw - frameAvg) * .10; const out = Math.max(raw * .25, frameAvg + owed * .12); owed += raw - out; return out;
}
function loop(ts) {
  const elapsed = Math.min(1, window.__dt ?? frameTime(ts));
  const dt = Math.min(0.1, elapsed);
  if (pv) slowK = pv.view.slow; else if (cine?.e) slowK = cine.e.slow; else slowK += ((ui.slow ? .22 : 1) - slowK) * Math.min(1, dt * 6);
  SHARED.uTime.value += dt * slowK;
  const running = play.playing && !play.seeking && !SIM.over;
  let renderRate=0;
  if (running) {
    const highlightTime = Math.min(elapsed, highlightLeft);
    highlightLeft -= highlightTime;
    const retreatTime = Math.min(elapsed, activeScene?.retreatLead ?? 0);
    if (activeScene) activeScene.retreatLead -= retreatTime;
    // 合戦の時計は、見ている高さで変えない。兵の動きは renderRate で実時間のまま流れる
    // 上へ引く間は、高さに合わせて少しずつ時計を速める。境目で一度に60倍へ跳ぶと、早送りに見えて兵の動きも切れる
    const cl = clearance(), near = Math.min(play.speed, 1.6 * ui.tempo), up = THREE.MathUtils.smoothstep(cl, 40, 130), wish = hot?.peek ? Math.min(play.speed, Math.max(near, (nextEventIn() - 30) / Math.max(3, (hot.plan ? 40 : 30) - hot.age))) : play.speed, /* 合間の寄りは、次の出来事までの時間を使い切らない速さで流す */ goal = ui.nearRT && troops.natural && !pv && !cine ? Math.min(wish, Math.max(near, paceLimit(), play.autoCam && !manualCamera ? wish * .5 * up : 0)) : wish; // 地表の近くでも等速。速く動く隊が画の主役の時だけ落とす
    if (!(paceK > 0) || play.speed <= near || troops.fresh || !ui.nearRT) paceK = goal; else paceK *= Math.exp(THREE.MathUtils.clamp(Math.log(goal / paceK), -2.4 * elapsed, 1.3 * elapsed)); // 札やカットで高さが急に変わっても、時計はなだらかに
    const ground = ui.nearRT && paceK < play.speed * .97, pace = pv ? pv.view.rate * slowK : cine ? 0 : paceK * slowK;
    const standard = play.speed === STANDARD_SPEED && !ground && slowK > .99;
    const slow = standard && highlightTime > 0;
    const retreatSlow = standard && retreatTime > 0;
    const descentCall = activeScene?.info.shot === 'descent' && talks[0]?.items[1] && !talks[0].items[1].shown;
    const advance = descentCall ? Math.min(pace, 12) * elapsed :
      pace * (elapsed - (retreatSlow ? retreatTime * 11 / 12 : slow ? highlightTime * 0.25 : 0));
    const previous = play.gameT;
    let target = sceneClockTarget(elapsed, advance);
    renderRate = elapsed > 0 ? (target - previous) / elapsed : 0;
    const option = $('speed').selectedOptions[0];
    if (target < previous + advance && activeScene) option.label = '解説中・場面に合わせて進行';
    else if (descentCall && play.speed > 12) option.label = '松尾山の下山（1秒＝12秒）';
    else if (retreatSlow) option.label = '退き口（1秒＝5秒）';
    else if (slow) option.label = '見せ場（1秒＝45秒）';
    else if ((ground || hot?.peek) && play.speed > 1) option.label = '地上・近景の速さ';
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
  smoke.m.uniforms.uPx.value = eng.b.h / (2 * Math.tan(camera.fov * Math.PI / 360));
  troops.uRun.value = running ? 1 : 0; troops.spread = !pv; { const y = clearance(), q = THREE.MathUtils.smoothstep; U.uThin.value = pv || cine ? 1 : 1 - .52 * q(y, 7, 30) * (1 - .7 * q(y, 90, 220)); } // 見下ろして戦いを追う高さでは、煙を薄くして組み合う者を見せる
  updateEnvironment(pv?.view.envT ?? play.gameT); // 結びの映像は、決着の時刻によらず夕暮れで見せる
  moveCamera(dt);
  zoomCamera(dt);
  troops.leadStep(SIM, dt, a, marchPosition); followLead(dt); lampStep(dt); // 大将を先に動かしてから、同じ位置をカメラが追う
  updateDescentShot();
  updateSouthernShot();
  updateSasaoWatch(dt);
  updateRetreatCamera(dt, a);
  if (fly) {
    fly.k = Math.min(1, fly.k + dt / fly.dur);
    if (fly.path) { const f = fly; f.path.step(f.k); if (f.k >= 1 && fly === f) { fly = null; f.path.done?.(); } }
    else {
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
  }
  if (!fps || fly) controls.update();
  endingStep(elapsed);
  stepFps(dt); stepCamHint(dt);
  openingStep(); if (tour) tourStep(dt); peekStep(dt); markHot(dt); if (hot) hotStep(dt); if (cine) { cineStep(dt); if (cine?.auto && cine.seq && cine.e && cine.e.S.length < 6 && !cine.e.fog) { const f = U.uFogP.value, k = .42; f.y *= k; f.x *= .35 + .65 * k; } } if (!pv) U.uFilm.value.set(0, 0, 1, 0); /* 兵の泥はね・漆の擦れ・布の色あせは、ふだんの画面でも掛ける */ if (pv) { pv.step(elapsed); const f = U.uFogP.value, k = pv.view.mist; f.y *= k; f.x *= .35 + .65 * k; { const q = pv.view.film; U.uCloud.value.y = pv.view.csh ?? .55; U.uFilm.value.set(...(Array.isArray(q) ? q : [q, q, q]), pv.view.air); } if (pv.view.dusk) { const D = U.uSunDir.value, a = Math.atan2(D.x, D.z), el = pv.view.duskEl ?? .036; D.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)); if (pv.view.cloud) U.uCloud.value.x = pv.view.cloud; eng.haze = pv.view.haze ?? 4.6; eng.p.final.u.uWarm.value = pv.view.warm ?? 3.4; if (pv.view.low) { f.x = pv.view.low[2]; f.y = pv.view.low[0]; f.z = pv.view.low[1]; } } } // 結びは、日が沈みきる直前の色に寄せる
  keepAboveGround(); updateLens();
  if (draggingMap && controls.getDistance() < Math.min(3, clearance())) anchorTarget(); // ピンチで寄り切っても止まらない
  updateRetreatGuide();
  soundStep(dt); // 差し込みの場面がカメラを置いた後に聞く。先に聞くと、耳だけ上空に残る
  draw(dt, a, renderRate);
  updateLabels(a);
  updateFrontGuide();
  updateTalk(a);
  $('clock').textContent = `${hhmm(play.gameT)}`;
  $('koku').textContent = play.seeking ? '指定時刻へ移動中' : koku(play.gameT);
  if (!play.seeking && !$('seek').matches(':active')) $('seek').value = play.gameT; { const s = $('seek'), w = ((s.value - s.min) / (s.max - s.min) * 100).toFixed(1) + '%'; if (s.dataset.w !== w) s.style.setProperty('--now', s.dataset.w = w); }
  frames++; fpsT += dt;
  if (fpsT > 0.5) { updateArmyInfo(); showStats(frames / fpsT); frames = 0; fpsT = 0; }
  if (!window.__manual) requestAnimationFrame(loop);
}
addEventListener('resize', () => {
  if (pv) { pv.fit(); return; } camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  eng.resize();
});

// ───────────────── 描画の駆動と品質 ─────────────────
const _dir = new THREE.Vector3();
// 視界の下端に並べた光線で、最も近い地面までの距離を求める（影の分割と近接面に使う）
let nearGround = 100;
function nearestGround() {
  let best = 9000; const h0 = camera.position.y - heightAt(camera.position.x, camera.position.z);
  for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [0, -.4], [-.6, -.4], [.6, -.4]]) {
    _dir.set(x, y, .5).unproject(camera).sub(camera.position).normalize();
    let t = Math.max(.5, h0 * .3); for (let i = 0; i < 40 && t < best; i++) { const d = camera.position.y + _dir.y * t - heightAt(camera.position.x + _dir.x * t, camera.position.z + _dir.z * t); if (d < .15 + t * .01) break; t += Math.max(.4, d * .75); } best = Math.min(best, t); }
  // 谷へ向いた時は地面が遠く、手前の境目が兵より奥へ行ってしまう。近くの隊と大将までの距離でも抑える
  const c = camera.position, lim = (x, z, r) => { const d = hyp(x - c.x, z - c.z); if (d - r < best * .25) best = Math.min(best, Math.max(2, hyp(d, Math.max(0, c.y - heightAt(x, z) - 6)) - r) * 4); };
  for (const g of SIM?.cohorts ?? []) if (g.n) lim(g.x, g.z, 18); for (const l of troops.leads ?? []) if (l.x) lim(l.x, l.z, 3);
  return best;
}
let lastCam = '', stillFor = 0, lastTree = '';
let slowK = 1;
let drawnSeek = -1;
function draw(dt, a, rate = 0) {
  if (drawnSeek !== seekVersion) { drawnSeek = seekVersion; troops.fresh = 1; }
  world.clearing.value = pv ? pv.view.clear : cine ? cine.e?.clear ?? 6 : hot ? 7 : closeTalk ? 5 : openCam?.view?.clear ?? 0; eng.lens = pv ? .25 : cine ? .65 : closeTalk ? .96 : .25; const Q = eng.Q; world.update(camera.position, heightAt(camera.position.x, camera.position.z), eng.fire ?? 0);
  camera.updateMatrixWorld(); camera.updateProjectionMatrix(); nearGround = nearestGround();
  troops.U.uPxW.value = 2 * Math.tan(camera.fov * Math.PI / 360) / eng.b.h;
  troops.fence = world.fence; world.fence.step(SIM.cohorts, play.gameT, dt * slowK, !pv && !cine, camera.position); troops.update(SIM, dt, a, marchPosition); troops.dust(1 - U.uWet.value * .75, dt); troops.agents.look(controls.target); troops.camera = camera; troops.staged = !!pv; troops.runPose(renderer, play.playing || SIM.t <= T_START || SIM.over ? dt * slowK * ui.tempo : 0, rate / ui.tempo); troops.flash(camera);
  const d = camera.position.distanceTo(controls.target), k = camera.matrixWorld.elements.map((v) => v.toFixed(3)).join(); stillFor = k === lastCam && !play.playing ? stillFor + 1 : 0; lastCam = k;
  if (pv) { eng.focus = pv.view.focus; eng.dofK = .30 * pv.view.dof; } else if (cine?.e) { eng.focus = cine.e.focus; eng.dofK = ui.dof ? .30 * cine.e.dof : 0; } else { eng.focus += (d - eng.focus) * Math.min(1, dt * 6); } if (!cine?.e && !pv) eng.dofK = ui.dof && !fps ? (hot?.shot?.dof ?? tour?.dof ?? 1) * (1 - THREE.MathUtils.smoothstep(d, 14, 150)) * (closeTalk ? .40 : .24) : 0; if (!pv && !cine) troops.agents.still = !!closeTalk;
  eng.cull = world.cull; eng.onLod = (view, cam) => { world.lod(view, cam, Q.lod); troops.lod(view, cam, Q.lod); };
  if (!pv?.dark) troops.crowd(renderer, camera, (!pv || pv.ending) && !cine && window.__crowd !== 0); const veiled = !cardEl.hidden && cardEl.querySelector('.cine-fig')?.dataset.veil === '1' && !closeTalk; if (!pv?.dark && !veiled) eng.render(dt, nearGround, stillFor > 3); else troops.E.uCam.value.copy(camera.position);
}
let paceK = 0; const ui = { dof: true, chosen: false, slow: false, nearRT: true, tempo: 1.35 };
let quality = 'ultra';
function setQuality(id, extra = {}) { quality = id; const q = { ...PRESETS_Q[id], ...extra }; eng.setQuality(q); if (troops.agents) troops.agents.max = { light: 350, high: 900, ultra: 1600, insane: 2600 }[id] ?? 1200; troops.hMax = { light: 10, high: 45, ultra: 110, insane: 260 }[id] ?? 45; troops.furMax = { light: 1, high: 3, ultra: 5, insane: 8 }[id] ?? 3; troops.U.uFurK.value = { light: 8, high: 14, ultra: 18, insane: 26 }[id] ?? 14; world.setGrass(q.grass); world.buildTrees(q.treeStep); $('trees').textContent = `樹木 ${world.treeCount.toLocaleString()} 本`; $('q').value = id; lowNote(''); }
const lowNote = (t) => { $('qnote').textContent = t; };
function gpuName() { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); }
function pickQuality() {
  const g = gpuName(), q = new URLSearchParams(location.search).get('q'); let id = 'high', chosen = false;
  if (/swiftshader|llvmpipe|software/i.test(g) || matchMedia('(pointer: coarse)').matches) id = 'light';
  else if (/RTX|RX\s?(6[7-9]|7|9)\d|Radeon Pro|Apple M\d+ (Pro|Max|Ultra)|Apple M[3-9]/i.test(g)) id = 'ultra';
  let saved; try { saved = localStorage.getItem('sekigahara.max.q'); } catch {}
  if (PRESETS_Q[saved]) { id = saved; chosen = true; } if (PRESETS_Q[q]) { id = q; chosen = true; }
  return { id, chosen };
}
function initQuality() {
  const g = gpuName(), P = pickQuality(), id = P.id; if (P.chosen) ui.chosen = true;
  $('q').innerHTML = Object.entries(PRESETS_Q).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
  $('q').onchange = (e) => { ui.chosen = true; try { localStorage.setItem('sekigahara.max.q', e.target.value); } catch {} setQuality(e.target.value); };
  $('gv').onchange = (e) => { eng.view = +e.target.value; eng.fresh = 1; }; $('dofc').onchange = (e) => { ui.dof = e.target.checked; }; $('expo').oninput = (e) => { eng.expBias = 2 ** +e.target.value; };
  $('gpu').textContent = g.replace(/^ANGLE \((.*)\)$/, '$1').split(',').slice(0, 2).join(' ').slice(0, 60);
  $('tourBtn').onclick = () => { $('start').hidden = true; startTour(); };
  addEventListener('keydown', (e) => { if (editingControl(e.target)) return; if (e.code === 'KeyH') document.body.classList.toggle('bare'); if (e.code === 'Escape' && tour) stopTour(); });
  renderer.domElement.addEventListener('pointerdown', () => { if (tour) stopTour(); }); $('bareBtn').onclick = () => document.body.classList.add('bare'); $('bareOff').onclick = () => { document.body.classList.remove('bare'); stopTour(); };
  $('slowBtn').onclick = toggleSlow; $('hotNext').onclick = goHot; $('hotBack').onclick = () => { mode = 'drama'; leaveHot(); }; window.__startCine = startCine; $('cineBack').onclick = leaveCine; $('cineAgain').onclick = () => cine?.e && playCine(cine); if (window.__manual !== undefined) window.__cine = () => cine, window.__hot = () => hot, window.__lead = (id) => leadShot(id, { event: {} }); addEventListener('keydown', (e) => { if (e.code === 'Escape' && cine) leaveCine(); if (e.code === 'Escape' && hot && !fps && !e.defaultPrevented) leaveHot(); }, true); $('aiC').onchange = (e) => { troops.agents.on = e.target.checked; }; $('tempo').onchange = (e) => { ui.tempo = +e.target.value; }; $('flagQ').onchange = (e) => { troops.flag.value = +e.target.value; }; $('nearRT').onchange = (e) => { ui.nearRT = e.target.checked; }; $('mbc').onchange = (e) => { eng.blur = e.target.checked; };
  setQuality(id);
}
function toggleSlow() { ui.slow = !ui.slow; $('slowBtn').classList.toggle('on', ui.slow); document.body.classList.toggle('slow', ui.slow); }
function showStats(fps) {
  const b = eng.b; $('fps').textContent = `${Math.round(fps)} fps ／ 内部 ${b.w}×${b.h}`; $('tri').textContent = `三角形 ${(eng.tris / 1e6).toFixed(1)}M ／ 画面内の兵 ${(troops.seen || 0).toLocaleString()} ／ 個別AI ${(troops.agents?.count || 0).toLocaleString()}人`;
}

// ───────────────── 鑑賞モード：描画の見どころを順に巡る ─────────────────
// 時刻・位置・注視点(経緯度と地面からの高さ)・移動量。合戦の計算はその時刻のものをそのまま使う。
const SHOTS = [
  { t: 7.55, from: [136.4745, 35.3600, 230], to: [136.4610, 35.3660, 0], drift: [-190, -70, -60], sec: 15, text: '午前7時半。前夜の雨が霧になって盆地に溜まり、低い朝日が筋を引く' },
  { t: 7.7, unit: 'fukushima', back: [-20, 3.6, 9], look: [14, 2.3, 0], drift: [9, .5, 0], sec: 13, text: '開戦前の福島隊。具足の札、旗の紋、足元の刈株まで一人ずつ立体' },
  { t: 8.35, unit: 'ukita', back: [70, 13, 46], look: [0, 3, 0], drift: [-26, -4, -22], sec: 15, text: '宇喜多隊と福島隊。撃ち合いの煙は光と影を受ける厚みのある雲になる' },
  { t: 9.0, unit: 'sakon', back: [-62, 15, 24], look: [30, 1, -4], drift: [18, -5, -18], sec: 15, text: '笹尾山の麓、石田方の前衛。竹の柵の先に東軍の諸隊が押し寄せる' },
  { t: 9.6, duel: true, drift: [2.5, -.2, 2.5], sec: 18, text: '宇喜多隊と東軍の乱戦。一人ずつ相手を見つけて斬り結び、槍と槍がぶつかる' },
  { t: 10.5, unit: 'kobayakawa', back: [-74, 26, 44], look: [40, -4, -10], drift: [22, 6, -40], sec: 14, text: '松尾山の小早川隊。1万5千は、まだ動かない' },
  { t: 12.4, unit: 'otani', back: [-46, 9, -40], look: [8, 2, 0], drift: [28, 2, 16], sec: 14, text: '正午すぎ。寝返りの軍勢が大谷隊へなだれ込む' },
  { t: 16.7, from: [136.4830, 35.3620, 130], to: [136.4600, 35.3650, 60], drift: [-140, 30, 0], sec: 16, text: '日暮れ。戦の終わった盆地に、低い夕日が差し込む' },
];
troops.now = () => pv ? pv.T : performance.now() / 1000;
let tour = null; if (window.__manual !== undefined) window.__tour = (i) => startTour(i);
// 乱戦のうち、横から見て一番ひらけている組を選び、その脇の低い位置を返す
function openDuel(who, side, h) {
  troops.update(SIM, 0, 1, marchPosition); let best = null; const on = SIM.cohorts.filter((c) => c.n);
  for (const d of troops.duels()) { if (d.k < 9 || !(who.test(d.a.company.unit.id) || who.test(d.b.company.unit.id))) continue;
    for (const sg of [1, -1]) { const x = d.x + d.dz * side * sg, z = d.z - d.dx * side * sg; let m = 1e9; for (const c of on) if (c !== d.a && c !== d.b) m = Math.min(m, Math.hypot(c.x - x, c.z - z)); const sc = Math.min(m, 40) + d.kind * 3; if (!best || sc > best.sc) best = { sc, d, x, z }; } }
  if (!best) { const c = on.find((c) => who.test(c.company.unit.id)) ?? on[0]; best = { d: c, x: c.x + 20, z: c.z + 20 }; }
  const { d, x, z } = best; return [new THREE.Vector3(x, heightAt(x, z) + h, z), new THREE.Vector3(d.x, heightAt(d.x, d.z) + 1.3, d.z)];
}
// ───────────────── 見かた：ドラマ・激戦・自由視点 ─────────────────
function markMode() { for (const m of ['drama', 'free', 'hot']) { document.body.classList.toggle('m-' + m, mode === m); $({ drama: 'mDrama', free: 'mFree', hot: 'mHot' }[m]).classList.toggle('on', hot ? m === 'hot' : mode === m); } }
function setMode(m, start) {
  if (cine || pv) return; if (tour) stopTour(); if (m === 'hot') { goHot(); return; } const was = mode; mode = m; play.autoCam = m === 'drama'; if (m === 'free') { clearTalks(); closeCard(); pendingCards.length = 0; if (closeTalk) takeCameraControl(); fly = null; } else { stopFps(); manualCamera = false; }
  if (hot) leaveHot(); else if (start && ($('start').hidden === false || was !== m)) setPlaying(true); markMode();
}
// ───────────────── 激戦区：寄り・引き・望遠・俯瞰を切り替え、次の激戦へは空を渡っていく ─────────────────
const HOT_T0 = 8.1; // これより前は、近くで見る戦いがまだない
const HOT_T = 9.6; // 開戦前に押したときに進める時刻。時刻を戻すことはしない
const say = (text, ms = 4200) => { const n = $('notice'); n.textContent = text; n.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { n.hidden = true; }, ms); };
const fightLeft = () => play.gameT < HOT_T * 3600 || troops.duels().some((d) => d.k >= 4);
let hotCheck = 0; function markHot(dt) { if ((hotCheck -= dt) > 0) return; hotCheck = 1; const off = !fightLeft(); const early = play.gameT < HOT_T0 * 3600, key = off + '/' + early; if (key === markHot.key) return; markHot.key = key; for (const id of ['mHot', 'hotNext']) { $(id).classList.toggle('off', off); $(id).setAttribute('aria-disabled', off); } $('mHot').hidden = off || play.gameT < HOT_T0 * 3600; }
const fade = (on) => new Promise((ok) => { $('fade').classList.toggle('on', on); setTimeout(ok, window.__manual ? 0 : on ? 320 : 60); });
const setFov = (f) => { if (Math.abs(camera.fov - f) > .01) { camera.fov = f; camera.updateProjectionMatrix(); } }, hAt = (x, z, h) => new THREE.Vector3(x, heightAt(x, z) + h, z), sm = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
// 接敵している組が多く集まり、カメラを置く隙間のある所を選ぶ。直前に見た所は避ける
function hotSpot(seen, who) {
  troops.update(SIM, 0, 1, marchPosition); const D = troops.duels().filter((d) => d.k >= 4), on = SIM.cohorts.filter((c) => c.n); let best = null;
  for (const d of D) { if (who && !(who.test(d.a.company.unit.id) && who.test(d.b.company.unit.id))) continue; let heat = 0; for (const e of D) heat += Math.max(0, 1 - Math.hypot(e.x - d.x, e.z - d.z) / 70); const far = seen.reduce((m, q) => Math.min(m, Math.hypot(q.x - d.x, q.z - d.z)), 1e9);
    for (const sg of [1, -1]) { const x = d.x + d.dz * 10 * sg, z = d.z - d.dx * 10 * sg; let m = 1e9; for (const c of on) if (c !== d.a && c !== d.b) m = Math.min(m, Math.hypot(c.x - x, c.z - z)); const sc = Math.min(heat, 7) * 2.2 + Math.min(m, 22) * .55 + d.kind * 3 + d.k * .3 - (far < 160 ? 40 * (1 - far / 160) : 0) + Math.random() * 2; if (!best || sc > best.sc) best = { sc, d, x, z, sg }; } }
  return best;
}
// 鉄砲と弓が、間を空けて撃ち合っている所を選ぶ
function shootSpot(seen) {
  troops.update(SIM, 0, 1, marchPosition); const F = troops.firing(), on = SIM.cohorts.filter((c) => c.n), foeSide = (g) => (g.company.unit.group ?? g.company.unit).side; let best = null;
  for (const g of F) { if (g.role !== 'teppo') continue; let foe = null, fd = 1e9, bows = 0, guns = 0, back = 0; for (const q of on) { const d = Math.hypot(q.x - g.x, q.z - g.z); if (foeSide(q) !== foeSide(g)) { if (d < fd) { fd = d; foe = q; } } } if (!foe || fd > 130) continue; const dx = (foe.x - g.x) / fd, dz = (foe.z - g.z) / fd;
    for (const q of F) { const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < 75) q.role === 'yumi' ? bows += 1 - d / 90 : guns += 1 - d / 90; }
    const far = seen.reduce((m, q) => Math.min(m, Math.hypot(q.x - g.x, q.z - g.z)), 1e9), tree = world.treeObstacles.filter((t) => Math.hypot(t.x - g.x, t.z - g.z) < 40).length, wet = world.waterAt && world.waterAt(g.x + dx * fd / 2, g.z + dz * fd / 2) < 2 ? 4 : 0;
    const sc = Math.min(4, guns) * 1.6 + Math.min(4, bows) * 2.2 - Math.abs(fd - 42) * .05 - tree * .5 - wet - (far < 160 ? 12 : 0) + Math.random(); if (!best || sc > best.sc) best = { sc, sg: 1, d: { a: g, b: foe, x: g.x + dx * Math.min(16, fd * .35), z: g.z + dz * Math.min(16, fd * .35), dx: -dx, dz: -dz, k: 6, kind: 1, gap: fd } }; }
  return best;
}
// 鉄砲と矢が行き交う所を、列の斜め上から見渡す。撃っている組がいちばん多く画に入り、木に塞がれない側を選んで、列に沿ってゆっくり渡る
// その場所のまわりで、西軍から東軍へ向かう向き
function eastward(x, z, d) { const c = { E: [0, 0, 0], W: [0, 0, 0] }; for (const g of SIM.cohorts) { const q = c[(g.company.unit.group ?? g.company.unit).side]; if (g.n && q && Math.hypot(g.x - x, g.z - z) < 110) { q[0] += g.x * g.n; q[1] += g.z * g.n; q[2] += g.n; } } const { E, W } = c; let e = [E[0] / (E[2] || 1) - W[0] / (W[2] || 1), E[1] / (E[2] || 1) - W[1] / (W[2] || 1)]; if (!E[2] || !W[2] || Math.hypot(...e) < 6) { const k = (d.a.company.unit.group ?? d.a.company.unit).side === 'E' ? 1 : -1; e = [d.dx * k, d.dz * k]; } const l = Math.hypot(...e) || 1; return [e[0] / l, e[1] / l]; }
function overlook(b) {
  const d = b.d, m = (d.gap ?? 40) * .5, F = troops.firing(), hot1 = new Set(F), idle = SIM.cohorts.filter((g) => g.n && !hot1.has(g)), mx = d.a.x - d.dx * m, mz = d.a.z - d.dz * m, near = F.filter((g) => Math.hypot(g.x - mx, g.z - mz) < 60), mean = (k, o) => near.length ? (o + near.reduce((q, g) => q + g[k], 0) / near.length) / 2 : o, cx = mean('x', mx), cz = mean('z', mz); // 撃っている組が集まる側へ少し寄せる
  const trees = world.treeObstacles.filter((t) => Math.abs(t.x - cx) < 150 && Math.abs(t.z - cz) < 150), sun = U.uSunDir.value, D = eastward(cx, cz, d), V = [-D[1], D[0]], fov = 36, tx = Math.tan(fov * Math.PI / 360) * camera.aspect * .9; let best = null;
  // 画に入る撃ち手の多さ。真ん中ほど重く数え、手前を塞ぐ槍の列は減らす
  const seen = (p, c) => { const L = Math.hypot(c.x - p.x, c.z - p.z) || 1, ux = (c.x - p.x) / L, uz = (c.z - p.z) / L, at = (g) => { const ex = g.x - p.x, ez = g.z - p.z, a = ex * ux + ez * uz; return [a, Math.abs(ex * uz - ez * ux) / (Math.max(a, 1) * tx)]; }; let n = 0, k = 0; for (const g of F) { const [a, q] = at(g); if (a > 24 && a < 170 && q < 1) n += (g.role === 'yumi' ? 1.5 : 1) * Math.min(1, 80 / a) * (1.2 - .8 * q); } for (const g of idle) { const [a, q] = at(g); if (a > 0 && a < L * .8 && q < 1.1) k += .55; } return Math.min(9, n) - Math.min(4, k); };
  for (const w of [-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8]) /* 東軍が画面の右になる側からだけ撮る */ for (const R of [46, 54, 62]) for (const H of [22, 27]) for (const side of [1, -1]) { const ux = V[0] * Math.cos(w) + D[0] * Math.sin(w), uz = V[1] * Math.cos(w) + D[1] * Math.sin(w), p = hAt(cx + ux * R, cz + uz * R, H), c = hAt(cx, cz, 2.5), go = (v, k, h) => hAt(v.x + (c.x - v.x) * .14 + V[0] * k, v.z + (c.z - v.z) * .14 + V[1] * k, h), p1 = go(p, 9 * side, 8.5), c1 = go(c, 3 * side, 9); // 上から両軍の間を見せ、降りながら渡る。低くなると、矢が明るい空と靄を背に浮かぶ
    const sc = seen(p, c) + seen(p1, c1) - (sightCost({ T: troops, world, heightAt }, p, c, { trees, pad: 1.5 }) + sightCost({ T: troops, world, heightAt }, p1, c1, { trees, pad: 2 })) * .7 - Math.abs(R - 52) * .03 - Math.max(0, -(ux * sun.x + uz * sun.z) / (Math.hypot(sun.x, sun.z) || 1) + .1) * 7 /* 日を正面に受けると白くかすむ */; if (!best || sc > best.sc) best = { sc, p, c, p1, c1, H }; }
  const { p, c, p1, c1, H } = best, len = 11, go = track(p, p1, c, c1, len), late = (t) => { const x = Math.min(1, t / len); return len * (x * .2 + (1 - (1 - x) * (1 - x)) * .8); }; /* 早めに降りて、矢がよく見える低い所に長く留まる */ return { p, c, shot: { kind: 'overlook', t: 0, len, fov, step: (dt, t) => go(dt, late(t)) }, h1: H };
}
function hotName(d) { const n = (g) => { const u = g.company.unit; return (u.name ?? u.def?.name ?? '').replace(/隊$/, ''); }; $('hotName').textContent = `${hhmm(play.gameT)}　${n(d.a)}隊 と ${n(d.b)}隊`; $('peekName').textContent = `${n(d.a)}隊 と ${n(d.b)}隊`; }
async function goHot() {
  if (play.gameT >= HOT_T * 3600 && !hotSpot(hot?.seen ?? [])) { say(SIM.over || play.gameT > 14 * 3600 ? '激しい戦いは、もう終わりました。\n下の時刻を戻すと、戦いの最中を見られます' : 'いまは、近くで見られる激戦がありません。\n少し時を進めてください'); if (hot) leaveHot(); return; }
  if (hot?.busy) return; if (hot?.peek) dropPeek(false); if (tour) stopTour(); stopFps(); fly = null; if (closeTalk) takeCameraControl(); clearTalks(); closeCard(); pendingCards.length = 0;
  $('notice').hidden = true; const enter = !hot; if (enter) hot = { seen: [], last: null, shots: 0, kinds: [] }; const h = hot; h.busy = true; h.fly = null; document.body.classList.add('hot'); play.autoCam = false; $('hotBar').hidden = false; $('start').hidden = true; markMode();
  let b = hotSpot(h.seen), cut = false; if (!b) { cut = true; await fade(true); $('hotName').textContent = '戦いの最中へ時刻を移しています…'; await seek(Math.round(HOT_T * 1800) * 2, false); if (hot !== h) return; clearTalks(); closeCard(); pendingCards.length = 0; $('summary').hidden = true; play.autoCam = false; b = hotSpot(h.seen); }
  if (!b) { h.busy = false; await fade(false); leaveHot(); return; }
  h.seen.unshift({ x: b.d.x, z: b.d.z }); h.seen.length = Math.min(h.seen.length, 5); h.d = b.d; h.c = { x: b.d.x, z: b.d.z }; h.shots = 0; h.last = null; hotName(b.d); setPlaying(true);
  if (cut) { const d = b.d, X = b.x + d.dz * b.sg * 260, Z = b.z - d.dx * b.sg * 260; camera.position.copy(hAt(X, Z, 170)); controls.target.copy(hAt(d.x, d.z, 0)); camera.lookAt(controls.target); eng.fresh = 1; troops.fresh = 1; setTimeout(() => fade(false), 60); }
  glide(h, b); h.auto = true; h.busy = false;
}
// 今いる所から引いて舞い上がり、戦場の上を渡って、次の激戦のそばへ降りる
function landing(d, sg, t1) {
  const bl = blockers(d); let best = null; for (const g of [sg, -sg]) for (const f of [7, -7, 0, 13, -13]) for (const r of [19, 15, 24]) { const p = hAt(d.x + d.dz * g * r + d.dx * f, d.z - d.dx * g * r + d.dz * f, 5.2), low = p.clone(); low.y -= 2.2; const c = bl(p, t1) + bl(low, t1) + (world.waterAt && world.waterAt(p.x, p.z) < 1 ? 4 : 0) + (g !== sg ? 1.2 : 0) + Math.abs(f - 7) * .04 + Math.abs(r - 19) * .05; if (!best || c < best.c) best = { c, p }; } return best.p;
}
function glide(h, b) {
  const p0 = camera.position.clone(), t0 = controls.target.clone(), d = b.d, t1 = hAt(d.x, d.z, 1.6), p1 = landing(d, b.sg, t1), D = Math.hypot(p1.x - p0.x, p1.z - p0.z), back = new THREE.Vector3().subVectors(p0, t0).setY(0).normalize(), H = THREE.MathUtils.clamp(D * .15, 24, 110), side = Math.random() < .5 ? 1 : -1;
  h.fly = { p0, t0, p1, t1, D, back, H, side, k: 0, dur: THREE.MathUtils.clamp(3.6 + D / 170, 4.8, 9.5), fov: camera.fov, roll: 0 }; h.shot = null;
}
function glideStep(h, dt) {
  const f = h.fly; f.k = Math.min(1, f.k + dt / f.dur); const k = f.k, e = sm(k), up = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** .8 * (k > .5 ? sm((1 - Math.min(1, k * 1.02)) / .28) : 1) /* 着地の手前で下りる速さを落とす */, pull = Math.sin(Math.PI * Math.min(1, k * 2.4)) * (k < .42 ? 1 : 0), dx = f.p1.x - f.p0.x, dz = f.p1.z - f.p0.z, arc = f.side * Math.sin(Math.PI * e) * f.D * .13;
  const x = f.p0.x + dx * e + f.back.x * 13 * pull - dz / (f.D || 1) * arc, z = f.p0.z + dz * e + f.back.z * 13 * pull + dx / (f.D || 1) * arc, g0 = f.p0.y - heightAt(f.p0.x, f.p0.z), h0 = THREE.MathUtils.lerp(g0, f.h1 ?? 5.2, sm(k * 1.05)); let ground = heightAt(x, z); for (const q of [25, 60]) ground = Math.max(ground, heightAt(x + dx / (f.D || 1) * q * up, z + dz / (f.D || 1) * q * up) - q * .25);
  camera.position.set(x, ground + h0 + f.H * up, z);
  // 離れる戦いを見送り、行く手の軍勢を見渡し、降りる先を捉える
  const a = sm(k / .38), c = sm((k - .34) / .5), ahead = Math.min(1, e + .22), mx = f.p0.x + dx * ahead, mz = f.p0.z + dz * ahead, mid = hAt(mx, mz, 4); controls.target.copy(f.t0).lerp(mid, a).lerp(f.t1, c); { const q = controls.target, ex = q.x - x, ez = q.z - z, hd = Math.hypot(ex, ez), L = f.D || 1, m = 1 - (1 - (hd < 1 ? 0 : Math.min(1, hd / 60))) * sm((up - .15) / .4) * (1 - c * .55) /* 進む向きへ寄せる量も、w と一緒に無くす（一度に外すと、向きが1コマで跳ぶ） */, ux = (ex / (hd || 1)) * m + dx / L * (1 - m), uz = (ez / (hd || 1)) * m + dz / L * (1 - m), pt = Math.atan2(q.y - camera.position.y, Math.max(hd, 1)), w = sm((up - .15) / .4) * (1 - c * .55), pc = Math.max(pt, -.40), P = THREE.MathUtils.lerp(pt, pc, w), R = Math.max(hd, 40), n = Math.hypot(ux, uz) || 1; if (w > .001) q.set(x + ux / n * R, camera.position.y + Math.tan(P) * R, z + uz / n * R); } // 真下を向かず、行く手の戦場を見渡す
  { const q = controls.target, y = camera.position.y - heightAt(x, z), ex = q.x - x, ez = q.z - z, hd = Math.hypot(ex, ez) || 1, w = sm((y - 260) / 420) * sm(k / .3); if (w > 0) { const ux = ex / hd, uz = ez / hd, edge = Math.min(ux ? ((ux > 0 ? HALF.hx : -HALF.hx) - x) / ux : 1e9, uz ? ((uz > 0 ? HALF.hz : -HALF.hz) - z) / uz : 1e9), lim = -(Math.atan2(y, Math.max(edge, 800)) + camera.fov * Math.PI / 360 + .06), P = Math.atan2(q.y - camera.position.y, hd); if (P > lim) q.y = camera.position.y + Math.tan(Math.max(-1.45, THREE.MathUtils.lerp(P, lim, w))) * hd; } }
  // 向きは、狙う向きを少し遅れて追う。後ろへ飛び立つ時に狙いがカメラのすぐ脇を通ると、向きが 1 コマで 10 度も回るので、毎秒 97 度までにする。降りる先の脇を通りながら急に振り向かないように、降りる先まで 170 m を切ったら、着いた時の向き（yF・pF）へ寄せる
  { const q = controls.target, ex = q.x - x, ey = q.y - camera.position.y, ez = q.z - z, hd = Math.hypot(ex, ez), R = Math.hypot(hd, ey) || 1, W = (v) => Math.atan2(Math.sin(v), Math.cos(v)), y0 = Math.atan2(ex, ez), yF = Math.atan2(f.t1.x - f.p1.x, f.t1.z - f.p1.z), nr = sm((k - .5) / .15) * sm((170 - Math.hypot(f.t1.x - x, f.t1.z - z)) / 130), yw = W(y0 + W(yF - y0) * nr), pF = Math.atan2(f.t1.y - f.p1.y, Math.hypot(f.t1.x - f.p1.x, f.t1.z - f.p1.z)), pt = THREE.MathUtils.lerp(Math.atan2(ey, hd), pF, nr), step = (v, d, lim) => v + THREE.MathUtils.clamp(THREE.MathUtils.clamp(d * 4, -lim, lim) - v, -8 * dt, 8 * dt);
    if (f.yw === undefined) { const v = camera.getWorldDirection(new THREE.Vector3()); f.yw = Math.atan2(v.x, v.z); f.pt = Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)); f.vy = f.vp = 0; }
    const dy = W(yw - f.yw), dp = pt - f.pt; f.vy = step(f.vy, dy, 1.7); f.vp = step(f.vp, dp, 1.5); f.yw = W(f.yw + f.vy * dt); f.pt += f.vp * dt; const s = sm((k - .88) / .11), A = f.yw + W(yw - f.yw) * s, P = f.pt + (pt - f.pt) * s; q.set(x + Math.sin(A) * Math.cos(P) * R, camera.position.y + Math.sin(P) * R, z + Math.cos(A) * Math.cos(P) * R); }
  camera.lookAt(controls.target); f.roll += (-f.side * Math.sin(2 * Math.PI * Math.min(1, e)) * .13 - f.roll) * Math.min(1, dt * 3); camera.rotateZ(f.roll); setFov(THREE.MathUtils.lerp(f.fov, 38, sm(k * 1.3)) + 9 * up); camera.updateMatrixWorld();
  if (k >= 1 && f.then) { h.fly = null; h.shot = f.then; h.shots++; return; }
  if (k >= 1) { h.fly = null; h.shot = { kind: 'settle', t: 0, len: h.peek ? 2.6 : 5.5, fov: 38, step: orbit(controls.target.clone(), camera.position.clone(), { w: .035 * f.side, dolly: -.9, h: 3.0 }) }; }
}
// 注視点のまわりをゆっくり回りながら寄る・引く
function orbit(c, p, { w = .03, dolly = 0, h = null, follow = null, hy = 1.55 }) { let a = Math.atan2(p.x - c.x, p.z - c.z), R = Math.hypot(p.x - c.x, p.z - c.z), H = p.y - heightAt(p.x, p.z); return (dt, t) => { const f = follow?.(); if (f) { const e = 1 - Math.exp(-dt * 1.6); c.x += (f.x - c.x) * e; c.z += (f.z - c.z) * e; c.y += (heightAt(f.x, f.z) + hy - c.y) * e; } a += w * dt; R = Math.max(4.2, R + dolly * dt); if (h !== null) H += (h - H) * (1 - Math.exp(-dt * .5)); p.set(c.x + Math.sin(a) * R, 0, c.z + Math.cos(a) * R); p.y = heightAt(p.x, p.z) + H; return [p, c]; }; }
const track = (p0, p1, c0, c1, len) => { const p = p0.clone(), c = c0.clone(); return (dt, t) => { const k = sm(.5 + (t / len - .5) * .94) * .4 + t / len * .6; p.lerpVectors(p0, p1, k); c.lerpVectors(c0, c1, k); p.y = Math.max(p.y, heightAt(p.x, p.z) + .8); return [p, c]; }; };
// カメラと狙いの間をふさぐ木と竹矢来の重さ
function blockers(C) {
  const trees = world.treeObstacles.filter((t) => Math.abs(t.x - C.x) < 90 && Math.abs(t.z - C.z) < 90), pal = (world.palisade ?? []).filter((t) => !t[3] && Math.abs(t[0] - C.x) < 130 && Math.abs(t[1] - C.z) < 130);
  return (p, c, k = .3) => { const dx = c.x - p.x, dz = c.z - p.z, R = Math.hypot(dx, dz) || 1; let s = 0; for (const t of trees) { const ex = t.x - p.x, ez = t.z - p.z, a = (ex * dx + ez * dz) / R, q = Math.abs(ex * dz - ez * dx) / R; if (a > -1 && a < R * .72 && q < t.r + 1 + a * k && t.top > p.y + (c.y - p.y) * a / R - a * .16) s += 5; } let n = 0; for (const t of pal) { const ex = t[0] - p.x, ez = t[1] - p.z, a = (ex * dx + ez * dz) / R, q = Math.abs(ex * dz - ez * dx) / R; if (a > -1 && a < R - 3 && q < 1.5 + a * k * .7 && t[2] + 3.6 > p.y + (c.y - p.y) * a / R - a * .16) n++; } return s + Math.min(9, n * 1.5); };
}
function hotCut(h) {
  const L = troops.agents.all(), C = h.c, near = (a, R) => Math.hypot(a.x - C.x, a.z - C.z) < R, pairs = L.filter((a) => a.st === 'duel' && a.win && a.mate && a.t < 3.6 && near(a, 60) && !(h.foot && (a.type === 4 || a.mate.type === 4))), riders = L.filter((a) => a.type === 4 && a.st === 'run' && a.sv > 5 && near(a, 70)), guns = L.filter((a) => a.type === 1 && (a.st === 'aim' || a.st === 'load') && near(a, 70)), trees = world.treeObstacles.filter((t) => Math.abs(t.x - C.x) < 90 && Math.abs(t.z - C.z) < 90), d = h.d, V = [d.dz, -d.dx], ag = troops.agents.mem(), others = SIM.cohorts.filter((g) => g.n && !ag.has(g.id) && Math.hypot(g.x - C.x, g.z - C.z) < 120);
  // 邪魔の少なさ：レンズの前と、狙う相手までの間に立つ兵・馬・木を数える
  const duelers = L.filter((a) => a.st === 'duel'), sun = U.uSunDir.value, walls = (troops.curtains ?? []).filter((w) => Math.abs(w[0] - C.x) < 90 && Math.abs(w[1] - C.z) < 90), side3 = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const walled = (p, c) => { for (const w of walls) { if (side3(p.x, p.z, c.x, c.z, w[0], w[1]) * side3(p.x, p.z, c.x, c.z, w[2], w[3]) < 0 && side3(w[0], w[1], w[2], w[3], p.x, p.z) * side3(w[0], w[1], w[2], w[3], c.x, c.z) < 0) return 14; if (Math.hypot(w[0] - p.x, w[1] - p.z) < 5) return 6; } return 0; };
  const porters = L.filter((a) => a.type === 3), load = (p, c) => { const dx = c.x - p.x, dz = c.z - p.z, R = Math.hypot(dx, dz) || 1, w = Math.max(3.5, Math.min(9, R * .3)); let n = 0; for (const a of porters) { const ex = a.x - p.x, ez = a.z - p.z, t = (ex * dx + ez * dz) / R; if (t > 1 && t < R + 16 && Math.abs(ex * dz - ez * dx) / R < w * Math.max(.4, t / R)) n++; } return Math.min(8, n * .7); }; // 荷駄が画の中ほどに並ぶ向きは選ばない
  const cost = (p, c, clear = 1.6, whole = true) => { let s = p.y - heightAt(p.x, p.z) > 5.5 ? 0 : walled(p, c); const dx = c.x - p.x, dz = c.z - p.z, R = Math.hypot(dx, dz) || 1; for (const b of L) { const ex = b.x - p.x, ez = b.z - p.z, D = Math.hypot(ex, ez); if (D > R + 4) continue; const W = b.type === 4 ? 2.5 : 1, fix = b.st === 'duel' || b.st === 'align'; if (D < W + clear) s += fix ? 6 : 1.2; const t = (ex * dx + ez * dz) / R, q = Math.abs(ex * dz - ez * dx) / R; if (whole && t > 0 && t < R - 1.9 && q < W + .3) s += fix ? 4 : .35; else if (!whole && t > 0 && t < R * .4 && q < W + t * .25) s += fix ? 2 : .2; }
    let n = 0; for (const a of duelers) if (a.win) { const ex = a.x - p.x, ez = a.z - p.z, t = (ex * dx + ez * dz) / R, q = Math.abs(ex * dz - ez * dx) / R; if (t > 5 && t < R + 26 && q < t * .55) n++; } { const f = (dx * sun.x + dz * sun.z) / R, lo = Math.max(0, Math.min(1, (.62 - sun.y) / .22)); s += 2.6 - .75 * Math.min(6, n) - 1.5 * (1 - lo) * f + lo * 2.2 * Math.max(0, f - .25); } // 周りでも組が斬り結んでいて、日に向かう側から撮る
    for (const g of others) { const D = Math.hypot(g.x - p.x, g.z - p.z); if (D < 15) s += p.y - heightAt(p.x, p.z) > 5 ? 1 : 7; } for (const t of trees) { const ex = t.x - p.x, ez = t.z - p.z, a = (ex * dx + ez * dz) / R, q = Math.abs(ex * dz - ez * dx) / R; if (Math.hypot(ex, ez) < t.r + 2.5) s += 20; if (a > 0 && a < R + 1 && q < t.r * .5 + 1) s += 6; } s += front(p, c) + load(p, c); if (world.waterAt(c.x, c.z) < 2.5) s += 8; if (world.waterAt(p.x, p.z) < 1) s += 5; return s; }; // 川の中の斬り合いは選ばない
  // 手前の広い範囲に、大きな木や竹矢来が立ちはだからない所を選ぶ
  const front = blockers(C);
  const bestOf = (n, f) => { let b = null; for (let i = 0; i < n; i++) { const s = f(); if (s && (!b || s.s < b.s)) b = s; } return b; }, sg = () => Math.random() < .5 ? 1 : -1, R2 = (a, b) => a + (b - a) * Math.random();
  const mk = {
    // 斬り合う一組を、乱戦の中の一組として 10m 前後から
    close: () => pairs.length && bestOf(90, () => { const a = pairs[Math.floor(Math.random() * pairs.length)]; const x = (a.x + a.mate.x) / 2, z = (a.z + a.mate.z) / 2, w = Math.random() * 6.283, R = R2(9, 12.5), low = Math.random() < .3, p = hAt(x + Math.sin(w) * R, z + Math.cos(w) * R, low ? R2(1.3, 1.7) : R2(2.1, 3.1)), hy = low ? 1.9 : 1.6, c = hAt(x, z, hy); return { s: cost(p, c) + 2.4 * (1 - Math.abs(Math.sin(w - a.yaw))) + (a === h.last ? 6 : 0) + Math.max(0, a.t - 1.6) * .8, a, fov: R2(34, 40), len: R2(5.5, 7.5), step: orbit(c, p, { w: sg() * R2(.012, .035), dolly: Math.random() < .7 ? -.22 : .10, hy, follow: () => a.mate && !a.off ? { x: (a.x + a.mate.x) / 2, z: (a.z + a.mate.z) / 2 } : null }) }; }),
    // 少し引いて、幾組もの斬り合いと駆け込む新手を一枚に
    medium: () => bestOf(60, () => { const q = pairs[Math.floor(Math.random() * pairs.length)] ?? { x: C.x, z: C.z }, w = Math.random() * 6.283, R = R2(15, 21), p = hAt(q.x + Math.sin(w) * R, q.z + Math.cos(w) * R, R2(2.8, 5.2)), c = hAt(q.x, q.z, 1.7); return { s: cost(p, c, 2, false), fov: R2(34, 42), len: R2(6, 8), step: orbit(c, p, { w: sg() * R2(.012, .03), dolly: R2(-1.0, -.4), hy: 1.7 }) }; }),
    // 望遠：遠くの兵が折り重なり、手前を人影がよぎる
    tele: () => bestOf(40, () => { const w = Math.random() * 6.283, R = R2(42, 66), q = pairs[Math.floor(Math.random() * pairs.length)] ?? C, p = hAt(q.x + Math.sin(w) * R, q.z + Math.cos(w) * R, R2(7.5, 11.5)), c = hAt(q.x, q.z, 1.6), s = sg() * 3.4, u = [Math.cos(w) * s, -Math.sin(w) * s], len = R2(6, 8); return { s: cost(p, c, 2.4) + 1, fov: R2(9.5, 13), len, dof: 2, step: track(p, p.clone().add(new THREE.Vector3(u[0], 0, u[1])), c, c.clone().add(new THREE.Vector3(u[0] * 1.6, 0, u[1] * 1.6)), len) }; }),
    // 戦列に沿って横へ流す
    truck: () => bestOf(24, () => { const s = sg(), o = sg() * R2(14, 19), x = C.x + V[0] * -s * 17 + d.dx * o, z = C.z + V[1] * -s * 17 + d.dz * o, len = R2(7, 9), p = hAt(x, z, 6.4), p1 = hAt(x + V[0] * s * 30, z + V[1] * s * 30, 5.4); return { s: cost(p, hAt(C.x, C.z, 2), 2, false) + cost(p1, hAt(C.x, C.z, 2), 2, false), fov: 40, len, step: track(p, p1, hAt(C.x - V[0] * s * 9, C.z - V[1] * s * 9, 1.8), hAt(C.x + V[0] * s * 11, C.z + V[1] * s * 11, 1.8), len) }; }),
    // クレーン：高みから戦列の奥行きを見せ、兵の頭の高さまで降りる
    crane: () => bestOf(12, () => { const w = Math.atan2(V[0], V[1]) + (Math.random() < .5 ? 0 : Math.PI) + R2(-.5, .5), len = R2(8, 10), p = hAt(C.x + Math.sin(w) * 46, C.z + Math.cos(w) * 46, R2(19, 27)), p1 = hAt(C.x + Math.sin(w) * 21, C.z + Math.cos(w) * 21, 5.0); return { s: cost(p1, hAt(C.x, C.z, 2), 2.5, false), fov: 38, len, step: track(p, p1, hAt(C.x, C.z, 0), hAt(C.x, C.z, 2), len) }; }),
    // 引き：軍勢のうねりをゆっくり見渡す
    wide: () => bestOf(16, () => { const w = Math.atan2(d.dx, d.dz) + R2(-.9, .9) + (Math.random() < .5 ? Math.PI : 0), R = R2(75, 110), p = hAt(C.x + Math.sin(w) * R, C.z + Math.cos(w) * R, R2(20, 36)), c = hAt(C.x, C.z, 2), len = R2(6.5, 8.5); return { s: Math.min(12, front(p, c)), fov: R2(26, 34), len, step: orbit(c, p, { w: sg() * .022, dolly: -2.2 }) }; }),
    // 駆ける騎馬と並んで走る
    ride: () => { if (!riders.length) return null; return bestOf(24, () => { const a = riders[Math.floor(Math.random() * riders.length)], s = sg(), y = a.yaw, p = hAt(a.x + Math.sin(y) * 4.5 + Math.cos(y) * 9 * s, a.z + Math.cos(y) * 4.5 - Math.sin(y) * 9 * s, 2.2), c = hAt(a.x, a.z, 2.7); let vy = y; const q = hAt(p.x + Math.sin(y) * 14, p.z + Math.cos(y) * 14, 2.2), qc = hAt(c.x + Math.sin(y) * 14, c.z + Math.cos(y) * 14, 2.7); return { s: cost(p, c, 1.8) * .6 + cost(q, qc, 1.8) * .4 - Math.min(3, a.sv * .3), fov: 40, len: 5, r: a, step: (dt) => { vy += Math.atan2(Math.sin(a.yaw - vy), Math.cos(a.yaw - vy)) * (1 - Math.exp(-dt * 1.4)); const X = a.x + Math.sin(vy) * 4.5 + Math.cos(vy) * 9 * s, Z = a.z + Math.cos(vy) * 4.5 - Math.sin(vy) * 9 * s, e = 1 - Math.exp(-dt * 5); p.x += (X - p.x) * e; p.z += (Z - p.z) * e; p.y += (heightAt(p.x, p.z) + 2.2 - p.y) * e; c.x += (a.x - c.x) * e * 1.4; c.z += (a.z - c.z) * e * 1.4; c.y += (heightAt(a.x, a.z) + 2.7 - c.y) * e; return [p, c]; } }; }); },
    // 撃ち合い：鉄砲の列の斜め後ろから。筒先の火と、煙の向こうの敵を一枚に
    volley: () => { const N = guns.filter((a) => a.st === 'aim'), P = N.length ? N : guns; if (!P.length) return null; return bestOf(60, () => { const a = P[Math.floor(Math.random() * P.length)], y = a.yaw, s = sg(), f = [Math.sin(y), Math.cos(y)], r = [Math.cos(y) * s, -Math.sin(y) * s], o = R2(4.5, 9), b = R2(-6.5, -3), p = hAt(a.x + r[0] * o + f[0] * b, a.z + r[1] * o + f[1] * b, R2(2.5, 3.4)), c = hAt(a.x - r[0] * 3 + f[0] * 9, a.z - r[1] * 3 + f[1] * 9, 1.8); let n = 0; for (const q of guns) if (Math.hypot(q.x - a.x, q.z - a.z) < 11) n++; return { s: cost(p, c, 2, false) - Math.min(12, n) * .5, fov: 42, len: 5.6, step: track(p, p.clone().add(new THREE.Vector3(-r[0] * 2.2, .15, -r[1] * 2.2)), c, c.clone().add(new THREE.Vector3(-r[0] * 1.2, 0, -r[1] * 1.2)), 5.6) }; }); },
    // 弓衆の前の低い所から見上げる。放たれた矢が頭の上を越えていく
    bows: () => { const N = L.filter((a) => a.type === 2 && (a.st === 'aim' || a.st === 'load' || a.st === 'adv') && near(a, 95)); if (!N.length) return null; return bestOf(60, () => { const a = N[Math.floor(Math.random() * N.length)], y = a.yaw, s = sg(), f = [Math.sin(y), Math.cos(y)], r = [Math.cos(y) * s, -Math.sin(y) * s], o = R2(4.5, 8), b = R2(4, 8), p = hAt(a.x + r[0] * o + f[0] * b, a.z + r[1] * o + f[1] * b, R2(1.3, 1.8)), c = hAt(a.x - r[0] * 1.5 + f[0] * .5, a.z - r[1] * 1.5 + f[1] * .5, 3.1); let n = 0; for (const q of N) if (Math.hypot(q.x - a.x, q.z - a.z) < 10) n++; return { s: cost(p, c, 2, false) - Math.min(10, n) * .5, fov: 44, len: 5.2, step: track(p, p.clone().add(new THREE.Vector3(f[0] * 1.6, .1, f[1] * 1.6)), c, c.clone().add(new THREE.Vector3(0, .5, 0)), 5.2) }; }); },
    // 両軍の間を横から。左右から火と矢が行き交う
    exchange: () => { const o = overlook({ d }).shot; return { s: 0, fov: o.fov, len: 6.4, step: o.step }; },
    exchangeLow: () => bestOf(40, () => { const s = sg(), R = R2(44, 62), u = R2(-8, 8), m = Math.min(26, (d.gap ?? 40) * .5), cx = d.a.x - d.dx * m, cz = d.a.z - d.dz * m, p = hAt(cx + V[0] * s * R + d.dx * u, cz + V[1] * s * R + d.dz * u, R2(7, 13)), c = hAt(cx, cz, 5.5), len = 6.4; return { s: cost(p, c, 2, false), fov: 38, len, step: track(p, p.clone().add(new THREE.Vector3(-V[0] * s * 5, 0, -V[1] * s * 5)), c, c.clone().add(new THREE.Vector3(d.dx * 2, 0, d.dz * 2)), len) }; }),
    // 鉄砲足軽の肩ごし
    // 列の脇から、火蓋を切る横顔と、流れる煙の向こうの敵を
    guns: () => { if (!guns.length) return null; return bestOf(40, () => { const a = guns[Math.floor(Math.random() * guns.length)], y = a.yaw, s = sg(), f = [Math.sin(y), Math.cos(y)], r = [Math.cos(y) * s, -Math.sin(y) * s], o = R2(5.5, 8), b = R2(-1.5, 2.5), p = hAt(a.x + r[0] * o + f[0] * b, a.z + r[1] * o + f[1] * b, R2(2.0, 2.7)), c = hAt(a.x - r[0] * 3 + f[0] * 3.5, a.z - r[1] * 3 + f[1] * 3.5, 1.9); let n = 0; for (const q of guns) if (Math.hypot(q.x - a.x, q.z - a.z) < 9) n++; return { s: cost(p, c, 2.2, false) - Math.min(8, n) * .4, fov: 38, len: R2(6, 7.5), step: track(p, p.clone().add(new THREE.Vector3(f[0] * 1.8, .1, f[1] * 1.8)), c, c.clone().add(new THREE.Vector3(f[0] * 1.2, 0, f[1] * 1.2)), 7) }; }); },
  };
  const plan = h.plan?.shift(), w = { volley: 0, bows: 0, exchange: 0, exchangeLow: 0, close: 3.2, medium: 2.2, tele: 1.3, truck: 1.4, crane: 1.2, wide: 1.1, ride: 2.4, guns: 1.4 }, last = h.kinds[0], big = ['wide', 'crane', 'truck'], order = plan && mk[plan] ? [[1, plan], [0, 'guns'], [0, 'truck']] : Object.keys(mk).filter((k) => h.force ? k === h.force : w[k] > 0 && k !== last && !(big.includes(k) && big.includes(last))).map((k) => [Math.random() ** (1 / (w[k] * (h.kinds.slice(0, 3).includes(k) && k !== 'close' ? .25 : 1))), k]).sort((a, b) => b[0] - a[0]);
  for (const [, k] of order) { const s = mk[k](); if (!s || s.s > 13) continue; h.shot = { ...s, kind: k, t: 0 }; if (h.peek && !h.plan) h.shot.len = Math.min(5.2, h.shot.len); h.kinds.unshift(k); h.kinds.length = Math.min(4, h.kinds.length); h.shots++; if (s.a) { h.last = s.a; hotName({ a: s.a.G.g, b: s.a.mate.G.g }); } setFov(s.fov); eng.fresh = 1; const [p, c] = s.step(0, 0); eng.focus = p.distanceTo(c); if (['close', 'medium', 'truck', 'crane', 'guns', 'ride'].includes(k)) { setLens(p, c); troops.agents.clearLens(); } return true; }
  return false;
}
function setLens(p, c) { troops.agents.lens = { x: p.x, z: p.z, tx: c.x, tz: c.z, hw: Math.tan(camera.fov * Math.PI / 360) * camera.aspect }; }
// 低く寄っている間は、カメラと狙う相手のあいだを兵が通り過ぎても立ち止まらないようにする
function updateLens() { const A = troops.agents; if (pv || cine || closeTalk) { A.lens = null; return; } const p = camera.position, c = controls.target, d = Math.hypot(p.x - c.x, p.z - c.z), k = hot?.shot?.kind; if (k === 'guns' || k === 'volley' || k === 'bows' || k === 'exchange' || k === 'wide' || k === 'tele' || hot?.fly || fps || d < 4 || d > 34 || p.y - heightAt(p.x, p.z) > 8) { A.lens = null; return; } setLens(p, c); }
function lensBlocked() { const p = camera.position, e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / l, fz = -e[10] / l; if (p.y - heightAt(p.x, p.z) > 4.4) return false; for (const a of troops.agents.all()) { if (a.ex < .5 || Math.abs(a.x - p.x) > 6 || Math.abs(a.z - p.z) > 6) continue; const H = a.type === 4; for (const u of H ? [-1.4, 0, 1.4] : [0]) { const x = a.x + Math.sin(a.yaw) * u - p.x, z = a.z + Math.cos(a.yaw) * u - p.z, f = x * fx + z * fz, r = Math.abs(x * fz - z * fx); if (f > -.3 && f < (H ? 3.8 : 2) && r < f * .75 + (H ? .6 : .2)) return true; } } return false; }
function hotStep(dt) {
  const h = hot; if (h.busy || !h.auto || fps) return; if (h.fly) { glideStep(h, dt); return; } const s = h.shot; if (!s) { if (!hotCut(h)) h.auto = h.auto; return; }
  // 馬や兵がレンズのすぐ前に居座ったら、早めに次の画へ移る
  if (s.kind !== 'wide' && s.kind !== 'crane') { s.blk = lensBlocked() || (s.r && !(s.r.sv > 2.2)) ? (s.blk ?? 0) + dt : Math.max(0, (s.blk ?? 0) - dt * .5); if (s.blk > .35 && s.t > .5) { s.len = Math.min(s.len, s.t - .001); s.blk = -1.5; } }
  s.t += dt; if (s.t > s.len) { if (h.shots >= 4) { leaveHot(); return; } /* 寄り道は四カットで切り上げて、合戦へ戻る。「他の激戦区を見る」を押せば次の激戦へ */ if (h.peek && h.want && h.shots >= h.want) { s.len = s.t; return; } /* 合間は、決めたカットを見せ終えたら足さずに空へ戻る */ if (hotCut(h)) return; s.len += 1.5; }
  const q = dt * (.35 + .65 * slowK), [p, c] = s.step(q, s.t), t = troops.now(), j = camera.fov / 40; camera.position.copy(p); camera.position.y += (Math.sin(t * 1.9) + .5 * Math.sin(t * 3.3)) * .006 * j; camera.position.x += Math.sin(t * 1.3) * .006 * j; if (controls.target !== c) controls.target.copy(c); camera.lookAt(controls.target); camera.updateMatrixWorld();
}
// 空へ引いて、今の時刻のままシミュレーションへ戻る
function leaveHot(quick) {
  const h = hot; if (!h) return; if (h.peek) { dropPeek(true); return; } stopFps(); if (ui.slow) toggleSlow(); document.body.classList.remove('hot'); $('hotBar').hidden = true; hot = null; play.autoCam = mode === 'drama'; manualCamera = false; setFov(BASE_FOV); camera.up.set(0, 1, 0); $('speed').selectedOptions[0]?.removeAttribute('label'); $('fade').classList.remove('on'); markMode(); setPlaying(true); if (quick === true) return;
  const c = controls.target, v = new THREE.Vector3().subVectors(camera.position, c).setY(0).normalize(); if (!v.lengthSq()) v.set(0, 0, 1); flyCam(hAt(c.x + v.x * 520, c.z + v.z * 520, 330), hAt(c.x, c.z, 0), 3.4);
}
// ───────────────── 合間の寄り ─────────────────
// 会話も出来事もない間は、俯瞰から近くの激戦へ舞い降りて数カット見せ、また空へ戻る。次の出来事が近い時と、見る人が操作している時は入らない
let idleT = 0, peekT = 30, fovBack = false, shootShown = null, overShown = null; const peekSeen = [];
const nextEventIn = () => { let best = 1e9; for (const e of forecast?.log ?? []) if (e.t > play.gameT && e.t - play.gameT < best) { const i = evInfo(e); if (i && !i.brief) best = e.t - play.gameT; } return best; };
function peekStep(dt) {
  { const k = hot?.fly?.then?.kind ?? hot?.shot?.kind; if (k === 'overlook') troops.volley.value = 1; else if (hot || clearance() > 260) troops.volley.value = 0; } // 見渡しのあいだは、弓の組が続けて射る
  if (fovBack && !hot && !closeTalk && !cine && !pv) { const d = BASE_FOV - camera.fov; setFov(Math.abs(d) < .05 ? BASE_FOV : camera.fov + d * Math.min(1, dt * 1.6)); if (camera.fov === BASE_FOV) fovBack = false; }
  if (hot?.peek) { const h = hot, s = h.shot; h.age += dt; if (h.age > (h.plan ? 40 : 30) || (h.shots >= (h.want ?? 2) && s && s.t + dt >= s.len)) { const { pos, at } = h; dropPeek(false); flyCam(pos, at, 3.4); } return; }
  peekT += dt; const calm = mode === 'drama' && ui.cuts !== false && play.autoCam && play.playing && !play.seeking && !manualCamera && !draggingMap && !movementKeys.size && !hot && !cine && !pv && !fps && !tour && !fly && !closeTalk && !talks.length && !pendingCards.length && !activeScene && cardEl.hidden && $('start').hidden && !ui.slow && !SIM.over && !document.hidden && !followingRetreat() && !trackingRetreat && clearance() > 90 && innerWidth > 0;
  idleT = calm ? idleT + dt : Math.min(0, idleT + dt); // 開戦直後の撃ち合い（8時36分〜9時30分）は、一度は必ず見せる。間を置かず、降りる先も撃ち合っている所にする
  const T1 = play.gameT / 3600, over = T1 > 8.8 && T1 < 9.2 && overShown !== seekVersion && (shootShown === seekVersion || T1 > 8.87), shoot = over || (T1 > 8.6 && T1 < 9.5 && shootShown !== seekVersion); /* 8時50分を過ぎたら、もう一度だけ、鉄砲と矢の行き交う所を上から見渡す */ if (idleT < (shoot ? 1.2 : 2.6) || peekT < (shoot ? 8 : 36)) return; if (nextEventIn() < (shoot ? 40 : 55)) { idleT = 0; return; }
  const S0 = shoot ? shootSpot(peekSeen) : null, b = S0 ?? hotSpot(peekSeen, otaniFight() ? /^(otani|hiratsuka|kobaya|todo|kyogoku|wakisaka|ogawa|kutsuki|akaza)/ : undefined); if (S0) { if (over) overShown = seekVersion; else shootShown = seekVersion; } if (!b) { idleT = -5; return; } peekSeen.unshift({ x: b.d.x, z: b.d.z }); peekSeen.length = Math.min(peekSeen.length, 6);
  const h = hot = { peek: true, seen: [], last: null, shots: 0, kinds: [], age: 0, pos: camera.position.clone(), at: controls.target.clone(), d: b.d, c: { x: b.d.x, z: b.d.z }, auto: true, busy: false }; const O = S0 && over ? overlook(S0) : null; if (O) { h.plan = []; h.want = 1; } else if (S0) { h.plan = ['volley', 'bows', 'exchange']; h.want = 3; } play.autoCam = false; hotName(b.d); document.body.classList.add('peek'); glide(h, b); if (O) Object.assign(h.fly, { p1: O.p, t1: O.c, D: Math.hypot(O.p.x - h.fly.p0.x, O.p.z - h.fly.p0.z), h1: O.h1, then: O.shot }); h.fly.dur = THREE.MathUtils.clamp(4.2 + h.fly.D / 700 + clearance() / 1100, 4.8, 7.2);
}
// 切り上げる。back なら元の俯瞰へ戻し、そうでなければ今の位置に残す
function dropPeek(back) { const h = hot; if (!h?.peek) return; hot = null; peekT = 0; idleT = 0; document.body.classList.remove('peek'); play.autoCam = mode === 'drama'; camera.up.set(0, 1, 0); if (back) { camera.position.copy(h.pos); controls.target.copy(h.at); setFov(BASE_FOV); camera.lookAt(controls.target); eng.fresh = 1; troops.fresh = 1; } else fovBack = true; }
// ───────────────── 要の出来事に差し込む場面 ─────────────────
// 予告編で作り込んだ舞台を、その出来事の札が開く直前に短く見せる。戦況の計算はその間止まり、終われば元の画へ戻る
// 同じ場面は一度しか使わない。大谷・三成の崩れと石田隊への攻めは、実際の場所を見せてから本人へ寄る
const CUTS = {
  fukushima_clash: { k: 'clash', seq: [0, 1, 2], here: [['fukushima'], ['ukita']] }, // here＝[東の隊, 西の隊]。両軍がいま向き合っている所に舞台を据える
  kobaya_betray: { k: 'descent', seq: [0, 1] }, kobaya_early: { k: 'descent', seq: [0, 1] },
  ukita_flee: { k: 'rout', seq: [0, 2, 3], here: [['fukushima', 'terazawa', 'kobayakawa'], ['ukita']], ids: [['fukushima', 'yari', 8], ['kobayakawa', 'kiba', 4], ['ukita_front', 'yari', 7], ['ukita', 'yari', 3]] },
  // 鉄砲を撃つ場面（gunscene.js）。said は、場面の中で先に言い終える台詞の数
  nukegake: { k: 'gun', name: 'senjin', seq: [0], said: 1, left: true },
  sakon: { k: 'gun', name: 'sakon', seq: [0, 1, 2, 3], said: 2 },
  toi_deppo: { k: 'gun', name: 'toi', seq: [0, 1], said: 1 },
  shimazu_shoot: { k: 'gun', name: 'shimazu', seq: [0, 1], said: 1 },
  ii_wound: { k: 'shimazu', seq: [3, 6, 7], late: true }, // 先に題を出すと結末が分かるので、この場面だけは説明を後に出す
  honda_fall: { k: 'shimazu', who: 'honda', seq: [0], here: 'impact' }, // 軽く一カットだけ
};
// 専用の場面を据える所。両軍の隊の id を渡すと、ぶつかっている所の近くで、木・幕・柵・川と重ならない場所と向きを返す
function stagePlace(east, west) { troops.update(SIM, 0, 1, marchPosition); const p = findStage({ T: troops, SIM, world, heightAt, sun: U.uSunDir.value, east, west }); if (window.__manual) window.__place = p; return p; }
const wantCut = (e) => !!CUTS[e.id] && ui.cuts !== false && play.autoCam && play.playing && !fps && !tour && !play.seeking && !document.hidden;
async function cutIn(c, info, e, totals) {
  activeScene = { info, eventTime: e.t, finish() {}, readyAt: Infinity, paceUntil: Infinity, closingShot: 0, retreatLead: 0, late: c.late };
  const h = cine = { auto: true, pos: camera.position.clone(), at: controls.target.clone(), fov: camera.fov, busy: true, e: null, seq: c.seq, n: 0 }, over = new Promise((r) => { h.over = r; });
  try {
    await fade(true); if (closeTalk) { clearLeadShot(); document.body.classList.remove('closetalk'); } fly = null; controls.enabled = false; document.body.classList.add('cine', 'cutin'); document.body.classList.toggle('cutl', !!c.left); $('cineBar').hidden = false; $('cineText').textContent = ''; $('cineAgain').hidden = true; $('cineBack').textContent = 'スキップ';
    if (c.k === 'descent') { const { GLADE } = await import('./pvlist.js'); world.glade(GLADE, .05); h.glade = true; }
    const m = await import(c.k === 'gun' ? './gunscene.js' : c.k === 'shimazu' ? './scene.js' : './pvscene.js'), ctx = { T: troops, SIM, camera, target: controls.target, heightAt, sun: U.uSunDir.value, ids: c.ids, who: c.who, world, sound, U3: U, place: c.here === 'impact' ? e.impact && findRoad({ T: troops, world, heightAt, sun: U.uSunDir.value, ...e.impact }) : c.here ? stagePlace(...c.here) : null };
    h.e = c.k === 'gun' ? m.gunScene(c.name, ctx) : c.k === 'shimazu' ? m.shimazuScene(ctx) : m.pvStage(c.k, ctx); if (!h.e) throw new Error('役者の隊がいない');
    drawnSeek = seekVersion; troops.update(SIM, 0, 1, marchPosition); troops.fresh = 1; for (const a of h.e.st.cast) a.ex = 0; troops.runPose(renderer, 0, 0); h.e.cut(c.seq[0]); h.e.view(); eng.fresh = 1; h.busy = false; await fade(false);
  } catch (err) { console.warn('場面を飛ばします', err); h.busy = false; endCut(h); }
  await over; if (activeScene?.readyAt === Infinity && activeScene.eventTime === e.t) activeScene = null; unveilLog(); if (!activeScene) showCard(info, e, totals, false, true);
}
if (window.__manual) window.__cutIn = (id) => { const e = { id, t: SIM.t }; cutIn(CUTS[id], evInfo(e), e, null); }; // 検査用：一つの場面だけを開く
async function endCut(h) {
  if (cine !== h || h.busy) return; h.busy = true; await fade(true); h.e?.end?.(); troops.agents.end(); if (h.glade) world.glade(null); troops.extraDust = null; troops.muzzle.set(null); document.body.classList.remove('cine', 'cutin'); $('cineBar').hidden = true; $('cineBack').textContent = '← 戻る'; cine = null; controls.enabled = true; slowK = 1;
  camera.position.copy(h.pos); controls.target.copy(h.at); camera.fov = BASE_FOV; camera.updateProjectionMatrix(); controls.update(); eng.fresh = 1; troops.fresh = 1; h.over(); await fade(false);
}
// ───────────────── 名場面：島津の捨て奸 ─────────────────
const CINE_T = 15.2;
async function startCine() {
  if (cine || pv || hot?.busy) return; if (hot) { hot.busy = false; leaveHot(true); } if (tour) stopTour(); stopFps(); fly = null;
  const h = cine = { pos: camera.position.clone(), at: controls.target.clone(), fov: camera.fov, t: play.gameT, playing: play.playing, start: !$('start').hidden, autoCam: play.autoCam, busy: true, e: null }; await fade(true); document.body.classList.add('cine'); $('cineBar').hidden = false; $('cineText').textContent = ''; $('cineAgain').hidden = true; play.autoCam = false; controls.enabled = false; if (ui.slow) toggleSlow();
  await seek(Math.round(CINE_T * 1800) * 2, false); if (cine !== h) return; clearTalks(); closeCard(); pendingCards.length = 0; $('summary').hidden = true; const { shimazuScene } = await import('./scene.js');
  h.e = shimazuScene({ T: troops, SIM, camera, target: controls.target, heightAt }); await playCine(h);
}
async function playCine(h) { h.busy = true; h.e.done = false; $('cineAgain').hidden = true; drawnSeek = seekVersion; troops.update(SIM, 0, 1, marchPosition); troops.fresh = 1; for (const a of h.e.st.cast) a.ex = 0; troops.runPose(renderer, 0, 0); h.e.cut(0); h.e.view(); eng.fresh = 1; setPlaying(true); h.busy = false; cineCaption(); await fade(false); }
function cineCaption() { const e = cine.e, s = e.S[e.i], x = cine.seq ? s.say ?? '' : (s.text2 && e.t > s.len * .52 ? s.text2 : s.text) ?? ''; /* 合戦の途中に差し込む時は、上の説明があるので字を重ねない */ if (cine.cap !== x) { cine.cap = x; $('cineText').innerHTML = x; } }
function cineStep(dt) {
  const h = cine, e = h.e; if (h.busy || !e) return; const i = e.i; if (h.seq && e.t + dt >= (e.S[e.i].len)) { if (++h.n >= h.seq.length) { endCut(h); return; } e.cut(h.seq[h.n]); e.view(); } else e.step(dt); if (e.fresh || e.i !== i) { e.fresh = false; eng.fresh = 1; } cineCaption(); const s = e.S[e.i]; $('fade').classList.toggle('on', !!(s.black && e.t > s.len - .5) || (e.done)); if (e.done) { $('cineAgain').hidden = false; h.cap = null; }
}
async function leaveCine() { // 終わったら、その時刻のまま戦場を見渡す高さへ戻る

  const h = cine; if (!h || h.busy) return; if (h.auto) { endCut(h); return; } h.busy = true; await fade(true); const c = camera.position.clone(); troops.agents.end(); document.body.classList.remove('cine'); $('cineBar').hidden = true; cine = null; controls.enabled = true; slowK = 1; camera.fov = BASE_FOV; camera.updateProjectionMatrix(); play.autoCam = mode === 'drama'; $('speed').selectedOptions[0]?.removeAttribute('label');
  camera.position.set(c.x + 420, heightAt(c.x, c.z) + 380, c.z + 520); controls.target.set(c.x, heightAt(c.x, c.z), c.z); controls.update(); eng.fresh = 1; troops.fresh = 1; markMode(); setPlaying(true); await fade(false);
}
async function startTour(i = 0, back = tour?.back) { // back＝見終えた時、途中でやめた時に戻る先
  if (tour?.busy) return; stopFps(); takeCameraControl(); document.body.classList.add('touring'); const token = {}; tour = { i, k: 0, busy: true, token, back }; $('tourBack').hidden = !back;
  const s = SHOTS[i]; $('caption').hidden = false; $('caption').textContent = '時刻を移しています…'; setPlaying(false);
  await seek(Math.round(s.t * 1800) * 2, false); if (tour?.token !== token) return;
  clearTalks(); closeCard(); pendingCards.length = 0; $('summary').hidden = true; $('start').hidden = true; let p, q;
  if (s.duel) [p, q] = openDuel(/^ukita/, 11, 1.9); else if (s.unit) { const u = SIM.byId[s.unit], g = (u.cohorts ?? u.parts.flatMap((p) => p.cohorts)).filter((c) => c.n).sort((a, b) => (b.phase === 'contact') - (a.phase === 'contact'))[0] ?? u, y = g.yaw ?? 0, f = [Math.sin(y), Math.cos(y)], r = [Math.cos(y), -Math.sin(y)], at = ([a, h, b]) => { const x = g.x + f[0] * a + r[0] * b, z = g.z + f[1] * a + r[1] * b; return new THREE.Vector3(x, heightAt(x, z) + h, z); }; p = at(s.back); q = at(s.look); }
  else { const v = ([lo, la, h]) => { const [x, z] = ll2xz(lo, la); return new THREE.Vector3(x, heightAt(x, z) + h, z); }; p = v(s.from); q = v(s.to); }
  Object.assign(tour, { busy: false, s, p, q }); $('caption').textContent = s.text; play.speed = 15; $('speed').value = '15'; setPlaying(true); tourStep(0); eng.fresh = 1; eng.focus = p.distanceTo(q);
}
function stopTour() { if (!tour) return; const { back } = tour; tour = null; document.body.classList.remove('touring'); $('caption').hidden = $('tourBack').hidden = true; setPlaying(false); $('start').hidden = true; back?.(); }
$('tourBack').onclick = () => stopTour();
addEventListener('keydown', (e) => { if (tour?.back && e.key === 'Escape') { e.stopImmediatePropagation(); stopTour(); } }, true);
function tourStep(dt) {
  if (!tour?.s) return; tour.k += dt / tour.s.sec; const k = Math.min(1, tour.k), e = k * k * (3 - 2 * k), s = tour.s, u = tour.q.clone().sub(tour.p).setY(0).normalize(), r = new THREE.Vector3(-u.z, 0, u.x);
  fly = null; camera.position.copy(tour.p).addScaledVector(s.unit || s.duel ? u : new THREE.Vector3(1, 0, 0), s.drift[0] * e).addScaledVector(s.unit || s.duel ? r : new THREE.Vector3(0, 0, 1), s.drift[2] * e); camera.position.y += s.drift[1] * e;
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + (s.duel ? 1.2 : 2.2)); controls.target.copy(tour.q); camera.lookAt(tour.q); camera.updateMatrixWorld();
  if (tour.k >= 1 && tour.back && tour.i === SHOTS.length - 1) stopTour(); else if (tour.k >= 1 && (tour.back || !window.__manual)) startTour((tour.i + 1) % SHOTS.length);
}

// ───────────────── 予告編 ─────────────────
async function startPV(save) {
  if (cine || pv || hot?.busy) return; if (hot) { hot.busy = false; leaveHot(true); } if (tour) stopTour(); stopFps(); fly = null; if (closeTalk) takeCameraControl(); clearTalks(); closeCard(); pendingCards.length = 0; if (ui.slow) toggleSlow();
  const keep = { t: play.gameT, pos: camera.position.clone(), at: controls.target.clone(), start: !$('start').hidden, auto: play.autoCam, playing: play.playing, quality, speed: play.speed };
  const { makePV } = await import('./pv.js'); $('start').hidden = true; play.autoCam = false; controls.enabled = false; document.body.classList.add('pv');
  const api = { THREE, U, $, eng, world, troops, camera, controls, play, heightAt, ll2xz, seek, loop, setQuality, setPlaying, setFov, hotSpot, hotCut, marchPosition, get SIM() { return SIM; }, get quality() { return quality; },
    clean() { clearTalks(); closeCard(); pendingCards.length = 0; $('summary').hidden = true; $('dispatch').hidden = true; fly = null; manualCamera = false; },
    lead(id) { if (!leadShot(id, { event: {} })) return null; const f = fly; fly = null; closeTalk = null; document.body.classList.remove('closetalk'); const l = leadOf(id); return { p0: f.p0.clone(), p1: f.p1.clone(), c: f.t1.clone(), x: l.x, z: l.z }; }, unlead() { clearLeadShot(); },
    async done() { pv = null; clearLeadShot(); world.glade(null); world.clear(undefined, PRESETS_Q[quality].treeStep); troops.agents.end(); document.body.classList.remove('pv'); eng.pr = undefined; if (quality !== keep.quality) setQuality(keep.quality); slowK = 1; camera.fov = BASE_FOV; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); eng.resize(); await seek(keep.t, false); api.clean(); play.speed = keep.speed; camera.position.copy(keep.pos); controls.target.copy(keep.at); controls.enabled = true; controls.update(); play.autoCam = keep.auto; $('start').hidden = !keep.start; if (keep.start) { play.playing = false; syncPlayButton(); } else setPlaying(keep.playing); eng.fresh = 1; troops.fresh = 1; markMode(); } };
  pv = makePV(api); if (window.__manual) window.__pv = pv; pv.fit(); if (save) pv.ask(); else pv.play();
}
window.__startPV = startPV;
// ───────────────── 結び：夕暮れの戦場 → 結果 → 武将図鑑 → タイトル ─────────────────
// endingDue＝結びを待つ両軍の損害。台詞や寄りが残っていれば、終わるのを待って始める
let ending = null, endingDue = null, skipT = 0; const firstOpts = {}; // firstOpts＝開いた時の条件（?if= を含む）
// still＝映像を飛ばして、最後の一枚絵から始める
async function startEnding(T, still = false) {
  stopFps(); if (tour) stopTour(); if (closeTalk) endLeadShot({ event: {} }); fly = null; if (ui.slow) toggleSlow(); play.autoCam = false; controls.enabled = false;
  mode = 'drama'; markMode(); const h = ending = { T, busy: true, idle: 0, film: null }; await fade(true); clearTalks(); closeCard();
  const [{ makeEpilogue, EPILOGUE }, music] = await Promise.all([import('./epilogue.js'), import('../data/epilogue.js').catch(() => null)]), w = SIM.result?.winner, key = w === 'E' || w === 'W' ? w : 'D'; if (ending !== h) return;
  document.body.classList.add('ending'); $('ending').hidden = false; $('enWord').textContent = EPILOGUE.words[key]; h.len = EPILOGUE.len;
  pv = h.film = makeEpilogue({ THREE, eng, world, troops, camera, controls, heightAt, setFov, lead(id) { if (!leadShot(id, { event: {} })) return null; fly = null; closeTalk = null; document.body.classList.remove('closetalk'); SHARED.shotSubject.value.z = 1.95; /* 旗持ちと馬印も払う */ const l = leadOf(id); return { x: l.x, z: l.z }; }, unlead() { clearLeadShot(); } }, w);
  if (window.__manual) window.__pv = pv; pv.fit(); pv.start(); if (still) pv.skip(); sound.epilogue(music?.MUSIC, 0, still); h.busy = false; await fade(false);
}
// 映像を飛ばして、すぐ結果へ
function skipEnding() { const h = ending; if (!h || h.busy || h.shown) return; h.film.skip(); sound.epilogue(null, 1); }
function endingStep(dt) {
  if (endingDue && !ending && !pv && !hot && !cine && !activeScene && !talks.length && !pendingCards.length) { const T = endingDue; endingDue = null; startEnding(T, mode !== 'drama'); } // 自由視点では映像を飛ばし、最後の一枚絵だけを見せる
  const h = ending; if (!h || h.busy) return; const t = h.film.T, on = (el, a, b) => $(el).classList.toggle('on', t >= a && t < b);
  on('enWord', 5.7, 8.7); on('enTitle', 10.2, h.len - .5); on('enSkip', 3.5, h.len); $('enSkip').hidden = t >= h.len; // 飛ばす所は、少し経つか、手を動かした時にだけそっと出す
  if (t >= h.len && !h.shown) { h.shown = true; showSummary(h.T); }
  // 何も押されなければ、しばらくしてタイトルへ戻る。図鑑を読んでいる間と、手を動かしている間は待つ
  if (!h.shown) return; h.idle = $('zukan').hidden && !$('kaisetsu') && $('summary').querySelector('.sm-ifs').hidden ? h.idle + dt : 0; const left = ($('summary').classList.contains('read') ? 25 : 40) - h.idle; $('summary').classList.toggle('soon', left < 8); if (left <= 0) leaveEnding('title');
}
for (const k of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(k, () => { if (!ending) return; ending.idle = 0; $('enSkip').classList.add('near'); clearTimeout(skipT); skipT = setTimeout(() => $('enSkip').classList.remove('near'), 2500); }, { capture: true, passive: true });
$('enSkip').onclick = skipEnding;
addEventListener('keydown', (e) => { // 結びの間は戦場の操作を止める。Esc・Enter・Space で飛ばせる
  if (!ending || !$('zukan').hidden || $('kaisetsu') || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() === 'm') return; const ifs = $('summary').querySelector('.sm-ifs:not([hidden])'); if (ending.shown && ifs) { if (e.key === 'Escape') { showIfs(false); e.preventDefault(); } e.stopImmediatePropagation(); return; }
  if (ending.shown && (e.key === 'Tab' || ((e.key === 'Enter' || e.code === 'Space') && e.target.closest?.('button')))) return;
  if (!e.repeat && ['Escape', 'Enter', ' '].includes(e.key)) skipEnding(); if (e.key !== 'Tab') e.preventDefault(); e.stopImmediatePropagation();
}, true);
// to＝'title'（タイトルへ）、'again'（はじめから）、'field'（結びの前の戦場に戻り、自由に眺める）、'guide'（CG技術解説へ。暗いまま渡す）
async function leaveEnding(to) {
  const h = ending; if (h?.busy) return; if (h) h.busy = true; sound.epilogue(null, 2); await fade(true); showIfs(false);
  if (h) { h.film.end(); pv = null; ending = null; document.body.classList.remove('ending'); $('ending').hidden = true; controls.enabled = true; slowK = 1; }
  $('summary').hidden = true; camera.up.set(0, 1, 0); camera.fov = BASE_FOV; camera.updateProjectionMatrix(); troops.agents.end();
  if (to === 'title' && OPTIONS.some((o) => play.opts[o.id] !== firstOpts[o.id])) { Object.assign(play.opts, firstOpts); for (const q of $('ifs').querySelectorAll('select')) q.value = play.opts[q.dataset.opt]; await seek(T_START, false); buildMarkers(); } // タイトルからは、開いた時と同じ条件で始める
  else if (to === 'title' || to === 'again') await seek(T_START, false);
  mode = to === 'field' ? 'free' : 'drama'; play.autoCam = mode === 'drama'; const [x, z] = ll2xz(136.4990, 35.3560), [lx, lz] = ll2xz(136.4630, 35.3640), k = to === 'field' ? .45 : 1; // タイトルと同じ、盆地を見下ろす高み
  camera.position.set(lx + (x - lx) * k, heightAt(x, z) + 2100 * k, lz + (z - lz) * k); controls.target.set(lx, heightAt(lx, lz), lz); controls.update(); eng.fresh = 1; troops.fresh = 1; markMode();
  if (to === 'guide') { fade(false); return; }
  if (to === 'title') { play.playing = false; syncPlayButton(); $('start').hidden = false; $('startBtn').focus({ preventScroll: true }); } else if (to === 'again') setPlaying(true);
  await fade(false);
}
// ───────────────── 音 ─────────────────
let soundT = 0, soundS = null, gunCue = 0, cineSnd = false;
// 退き口：前へ逃げる島津の、大勢が走る音の大きさと向き。一番近い組までの距離を渡し、音の作り分けは sound.js の fleeing が決める
function fleeSound(c, h, rx, rz) { let d1 = 1e9, p = 0, q = 0; if (!cine) for (const id of ['shimazu', 'toyohisa']) { const u = SIM.byId[id]; if (!u?.n || u.status === 'gone' || u.order?.type !== 'path' || u.order.done) continue; for (const g of u.cohorts ?? u.parts.flatMap((s) => s.cohorts)) { if (!g.n) continue; const dx = g.x - c.x, dz = g.z - c.z, d = Math.hypot(dx, dz, h), w = 1 / (1 + (d / 20) ** 2); d1 = Math.min(d1, d); p += w * (dx * rx + dz * rz) / Math.max(d, 7); q += w; } } return [d1 < 1e9 ? 1 : 0, q ? p / q : 0, d1]; }
function soundStep(dt) {
  if (!sound.ctx()) return; const act = !!(cine?.e && !cine.busy); if (cineSnd && !act) sound.hush(); if (act && !cineSnd) soundT = 0; cineSnd = act; /* 場面を抜けたら、鳴り残りも止める */ const show = cine?.auto || (cine && cine.e), pvOn = !!pv && !pv.ending, talk = talks.length > 0; soundBoost = Math.max(0, soundBoost - dt / 45);
  if ((soundT -= dt) <= 0 || !soundS) {
    soundT = .16; const c = camera.position, h = clearance(), R = camera.matrixWorld.elements, l = Math.hypot(R[0], R[2]) || 1, rx = R[0] / l, rz = R[2] / l; let din = 0, roar = 0, mur = 0, hoof = 0, pan = 0, hp = 0, near = 1e9, fights = 0;
    if (cine?.e) { const E = cine.e, K = E.S.length > 6 ? 'shimazu' : CUTS_KIND(E); for (const a of E.st.cast) if (a.ex > .5 && (a.type === 4 || a.type === 7) && a.sv > 3) { const d = Math.hypot(a.x - c.x, a.z - c.z); hoof += .30 / (1 + d / 8); } din = K === 'clash' ? .9 : K === 'rout' ? .4 : 0; roar = K === 'shimazu' ? .12 : .85; near = 8; fights = K === 'shimazu' ? 0 : 200; if (E.gun) { ({ din = 0, roar = 0, near = 60 } = E.mix); fights = 0; } }
    else { for (const g of SIM.cohorts) { if (!g.n) continue; const dx = g.x - c.x, dz = g.z - c.z, d = Math.hypot(dx, dz, h); if (g.phase === 'contact') { fights++; const w = 1 / (1 + (d / 34) ** 1.7), w2 = 1 / (1 + (d / 120) ** 1.5); din += w * .30; roar += w2 * .10; pan += w * .30 * (dx * rx + dz * rz) / Math.max(d, 8); near = Math.min(near, d); } else if (d < 260) mur += .22 / (1 + (d / 40) ** 1.6); if (g.role === 'kiba' && d < 420 && Math.hypot(g.x - g.px, g.z - g.pz) > 3) hoof += .5 / (1 + (d / 40) ** 1.7); }
      if (troops.agents.count) for (const a of troops.agents.all()) if (a.type === 4 && a.G && a.sv > 4 && a.st !== 'dead') { const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz, h), w = .42 / (1 + (d / 9) ** 1.5); hoof += w; hp += w * (dx * rx + dz * rz) / Math.max(d, 3); } }
    const T = play.gameT / 3600, over = SIM.over || T > 14.6, f = Math.min(1, fights / 150); let level = fights ? 1 + 1.5 * f + .9 * Math.min(1, din) : 0; if (hot) level += .7; if (talk || !$('card').hidden) level -= .5; level += 1.4 * soundBoost; if (cine?.e?.gun) level = cine.e.mix.level ?? 1; else if (cine?.e) level = cine.e.S.length === 1 ? 3 : cine.e.S.length > 6 ? (cine.e.i >= 7 ? 3 : 2) : 4; if (T > 14.4 && T < 15.4 && !cine) level = Math.max(level, 2.2); if (!play.playing && !cine) level = 0;
    soundS = { ear: { x: c.x, z: c.z, h, rx, rz }, flee: fleeSound(c, h, rx, rz), run: play.playing || !!cine, mute: pvOn, music: cine?.e?.gun ? cine.e.mix.music ?? .5 : .62, talk, din: Math.min(1, din), roar: Math.min(1, roar), murmur: Math.min(1, mur), hoof: Math.min(1, hoof), pan: din ? pan / Math.max(din, .3) : 0, hpan: hoof ? hp / Math.max(hoof, .3) : 0, lp: Math.max(420, 9000 / (1 + Math.min(near, 900) / 45)), hlp: 2600, level };
  }
  soundS.mute = pvOn; soundS.talk = talk; sound.prelude(!!activeScene && !cardEl.hidden && !!cardEl.querySelector('.go') && !hot && !cine && !pvOn, false, (performance.now() - (cardEl.querySelector('.cine-fig')?.t0 ?? performance.now())) / 1000); sound.tick(dt, soundS);
  crowdShots(dt); if (act && !cine.e.gun && cine.e.S.length === 1 && cine.e.st.lead) { const c = camera.position, down = cine.e.st.lead.clip >= 0; if (down && gunCue !== 1) sound.at('shot', c.x, c.z, .75, -.14); gunCue = down ? 1 : 0; } // 本多忠勝の落馬：馬が崩れ始めた時の一発
  if (cine?.e && cine.e.S.length > 6) { const E = cine.e, k = E.i * 10; if (E.i === 6 && !cine.busy && E.t + dt >= 2.36 && gunCue !== k) { gunCue = k; const c = camera.position; sound.at('shot', c.x, c.z, 1, Math.max(0, 2.36 - E.t)); } if (E.i !== 6) gunCue = 0; }
}
// 群れで描く鉄砲組の銃声。列ごとに火を噴く頃合い（troops.js の姿勢の計算と同じ周期）に合わせ、近い組から鳴らす
const VOLLEY = { ishida_attack: ['kuroda', 'hosokawa', 'sakon', 'gamo', 'ishida'], ishida_fence: ['ishida', 'kuroda', 'sakon', 'gamo'], sakon: ['kuroda', 'sakon'], sakon_voice: ['kuroda', 'sakon'], ishida_hold: ['ishida', 'kuroda', 'hosokawa'], fukushima_clash: ['fukushima', 'ukita_front', 'ukita'], otani_front: ['todo', 'kyogoku', 'otani2'], konishi_pressure: ['konishi', 'tsutsui', 'oda'], ishida_isolated: ['ishida', 'kuroda', 'tanaka'] };
let moreT = 0, moreId = null, shotTok = 0;
// 斉射の演出だけに使う。候補の敵を一度だけ区画に分け、元の隊順で先頭8組を取る。
// 128mの区画なので、縦横とも95m未満の候補は自区画と周囲8区画に必ず入る。
function volleyGroups(units) {
  const cells = new Map(), key = (g) => Math.floor(g.x / 128) + 1024 * Math.floor(g.z / 128);
  for (const f of SIM.cohorts) {
    if (!f.n || f.role === 'nimotsu') continue;
    const k = key(f);
    let cell = cells.get(k);
    if (!cell) cells.set(k, cell = []);
    cell.push(f);
  }
  function hasEnemy(g) {
    const k = key(g), side = g.company.unit.side;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cell = cells.get(k + dz * 1024 + dx);
      if (!cell) continue;
      for (const f of cell) {
        if (f.company.unit.side !== side && Math.abs(f.x - g.x) < 95 && Math.abs(f.z - g.z) < 95) return true;
      }
    }
    return false;
  }
  const out = [];
  for (const id of units) {
    const u = SIM.byId[id];
    if (!u) continue;
    let n = 0;
    for (const g of u.cohorts ?? u.parts?.flatMap(p => p.cohorts) ?? []) {
      if (!g.n || g.role !== 'teppo' || !hasEnemy(g)) continue;
      out.push(g.id);
      if (++n === 8) break;
    }
  }
  return out;
}
function crowdShots(dt) {
  const id = activeScene?.info ? cameraScene?.event?.id : null;
  if ((moreT -= dt) <= 0 || id !== moreId) {
    moreT = 1; moreId = id;
    const units = id && VOLLEY[id];
    troops.fireMore = units ? volleyGroups(units) : null;
  }
  if (cine || pv || !play.playing || !troops.fire?.size) return; const c = camera.position, h = clearance(), now = SHARED.uAnim.value, ag = troops.agents.mem(); if (h > 300) return; shotTok = Math.min(3, shotTok + dt * 5.5); if (shotTok < 1) return; // 一秒に五、六発まで
  for (const g0 of troops.fire) { const g = SIM.cohorts[g0]; if (!g?.n || ag.has(g0) || g.role !== 'teppo') continue; const d = Math.hypot(g.x - c.x, g.z - c.z, h); if (d > 300 || shotTok < 1) continue; for (let r = 0; r < 3; r++) { const ph = (now + g0 + r * 3) % 9, w = ph > 5.0 && ph < 6.6; if (!w || shotTok < 1 || Math.random() > dt * 2.4 * (1 - d / 330)) continue; shotTok--; sound.at('gun', g.x + (Math.random() - .5) * 14, g.z + (Math.random() - .5) * 14, .8 + Math.random() * .4, 0); } }
}
const CUTS_KIND = (E) => E.S.length === 1 ? 'shimazu' : E.G?.n?.length === 2 ? 'descent' : E.S.length === 4 ? 'rout' : 'clash';
function setSound(on, user) { sound.set(on, user); try { localStorage.setItem('sekigahara-sound', on ? '1' : '0'); } catch { /* 保存できない所では、その場限りにする */ } for (const b of document.querySelectorAll('.snd')) { b.title = on ? '音を消す' : '音を出す'; b.setAttribute('aria-pressed', String(on)); } }
{ let on = true; try { on = localStorage.getItem('sekigahara-sound') !== '0'; } catch { /* 既定のまま */ } setSound(on); for (const b of document.querySelectorAll('.snd')) b.onclick = () => setSound(!sound.on, true); $('sndVol').oninput = (e) => { sound.vol = +e.target.value; }; $('cutsC').onchange = (e) => { ui.cuts = e.target.checked; if (!ui.cuts && hot?.peek) dropPeek(true); };
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { if (!$('kaisetsu')) sound.wake(); }, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => sound.hide(document.hidden || !!$('kaisetsu')));
  addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) setSound(!sound.on, true); }); troops.agents.snd = (...q) => sound.at(...q); }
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
Object.assign(firstOpts, play.opts);
await loadNote('地表と畦・川を読み込んでいます', .6); await worldLoad;
await loadNote('森と村を植えています', .7);
world.buildVillages();
world.addFires(eng.fx, eng.depthU);
await loadNote('寄りの兵と武将を組み立てています', .78); await troops.loadHero((t) => new Promise((r) => setTimeout(r, 0)));
initQuality();
await loadNote('17万人を並べています', .85);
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
eng.warm(2, troops.warmList());
for (;;) { const P = renderer.info.programs, k = P.filter((p) => p.isReady()).length; if (k === P.length) break; await loadNote(`描画の準備をしています（シェーダー ${k} / ${P.length}）`, .9 + .1 * k / P.length); }
eng.plumes?.warmLocations?.();
loadEl.remove(); eng.nearWarm = window.__manual ? eng.warm(3) : new Promise((ok) => setTimeout(() => ok(eng.warm(3)), 200));
window.__ready = true; window.__snd = sound; if (!window.__manual) setTimeout(() => sound.load(), 700); window.__loop = loop; window.__seek = seek; if (window.__manual) { window.__sim = () => SIM; window.__record = () => { return ReplayPoints.pack(SIM, replayVisual()); }; } window.__g = { eng, world, troops, camera, controls, play, U, PRESETS, heightAt, ll2xz, startTour, stopTour, setPlaying, T3: THREE };
window.__sim = () => SIM;
loop();
