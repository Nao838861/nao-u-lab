// 兵・騎馬・旗指物。17万人の姿勢を先に1枚のテクスチャへ計算し（1人1画素）、
// 影4段と本描画はその結果を読むだけにする。前フレームの姿勢も残し、動きベクトルを作る。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, gMaterial, Pass, GLSL } from './engine.js';
import { rand } from './world.js';
import { makeAgents } from './agents.js';
import { makeMuzzle } from './muzzle.js';
import { makePlumes } from './plume.js';
import { FENCEGLSL } from './fence.js';
import { makeObst, OBGLSL } from './obst.js';
import { weld } from './weld.js';
import { CULL } from './cull.js';
import { furGeo, hairGeo } from './horselod.js';
import { B, bake, skin, REST, NB, STRIDE, T_FIRE, T_LOOSE, ZE } from './motion.js';
import { footman, kiba } from './bodies.js';
import { regularMid } from './regularMid.js';
import { WHO, whoOf, traits, lordKit } from './lords.js';

const sendPart = (a, lo, hi, w = 1) => { const u = a.updateRanges[0]; if (u) { lo = Math.min(lo, u.start / w); hi = Math.max(hi, (u.start + u.count) / w); } a.clearUpdateRanges(); a.addUpdateRange(lo * w, (hi - lo) * w); a.needsUpdate = true; }; // まだ送っていない分があれば合わせて送る
const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
const POSE_GLSL = `
float wrapA(float a) { return mod(a + PI, 2.0 * PI) - PI; }
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float soldierSeed() { return fract(aRank*271.79+fract(aCohort*0.7548777)*17.1); }
vec4 crowdSample(int id, int age) {
  int layer=(crowdHead+\${CROWD_SAMPLES}-age)%\${CROWD_SAMPLES};
  return texelFetch(crowdMap,ivec2(id%64,(id/64)*\${CROWD_SAMPLES}+layer),0);
}
// xyは組の足取り、zは列の向き、wは移動・交戦による列の乱れ。各兵が違う時点を辿る。
vec4 delayedPose(int id, float seconds) {
  // 最も早い兵も、歩いて到達した二点の間を動く。
  float age=1.0+seconds/\${CROWD_INTERVAL}-crowdPhase;
  int i=int(floor(age));
  vec4 recent=crowdSample(id,i), older=crowdSample(id,i+1);
  float t=clamp(age-float(i),0.0,1.0); // 番号と端数を別々に丸めると、切り替わる瞬間だけ一つ古い足跡を読んでしまう
  return vec4(mix(recent.xy,older.xy,t),recent.z+wrapA(older.z-recent.z)*t,mix(recent.w,older.w,t));
}
// 兵一人の足元（ワールド xz）と体の向き。yaw は rotY の角度（前 = (sin, cos)）。act は動きの大きさ（上下動用）
void unitPose(out vec2 foot, out float yaw, out float act) {
  vec2 slot=aSlot;
  vExit = 1.0;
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
  float sway=1.0-uCrowd; // 新しい群衆では、時計で揺れる目標を使わない（行ったり来たりの元になる）
  float delay=spread*reaction*(4.15+0.55*sway*sin(crowdTime*0.45+phase));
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
  float push=sway*sin(crowdTime*(0.30+0.18*seed)+phase+3.1*pocket);
  vec2 detour=vec2((side-0.5)*8.0+2.2*sway*sin(crowdTime*0.36+phase),
                   (pocket-0.5)*7.0+push*4.2)*past.w*spread;
  vec2 offset=behind+rotY(detour,past.z);
  gRout=state.w;
  if (state.w > 0.0) {
    // 潰走を始めた足元から、再生倍率に依存しない走幅で逃がす。旗も持ち主と同じ軌跡を取る。
    float age=max(0.0,uAnim-(state.w-1.0));
    float heading=pose.z+(seed-0.5)*0.38;
    float runAge=max(0.0,age-reaction*2.8);
    vec2 start=aFoot>=0.0?personal.zw:path.xy+rotY(local,pose.x);
    start+=behind+rotY(detour,past.z)*(1.0-smoothstep(1.0,4.5,age));
    foot=start+vec2(sin(heading),cos(heading))*runAge*(aFoot>=0.0?1.30:mix(4.2,5.4,seed));
    gRun=vec4(sin(heading),cos(heading),runAge,aFoot>=0.0?1.30:mix(4.2,5.4,seed));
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
    act=min(1.0,max(act,past.w)*(0.58+0.42*mix(1.0,sin(crowdTime*1.65+phase),sway)));
  }
}

`;
// ───────────────── 家紋・旗印 ─────────────────
// 識別色は前作のまま、意匠だけを足す。[種類, 紋の色, 帯の色]
const CREST = { ishida: ['txt6', '#111'], sakon: ['mitsuba', '#111'], gamo: ['tsuru', '#111'], shimazu: ['jumonji', '#fff'], toyohisa: ['jumonji', '#fff'], konishi: ['cross', '#fff'], ukita: ['ji', '#fff'], otani: ['cho', '#fff'], otani2: ['cho', '#fff'], hiratsuka: ['tomoe', '#fff'], wakisaka: ['wa2', '#fff'], kutsuki: ['meyui', '#fff'], ogawa: ['tachi', '#fff'], akaza: ['band', '#fff'], kobayakawa: ['kama', '#fff'], mori: ['mitsuboshi', '#fff'], kikkawa: ['hiki', '#fff'], ankokuji: ['hishi', '#fff'], natsuka: ['hanabishi', '#111'], chosokabe: ['katabami', '#fff'], ieyasu: ['aoi', '#14110c'], fukushima: ['yamamichi', '#fff'], ii: ['tachibana', '#f0c64a'], tadayoshi: ['aoi', '#111'], honda: ['hon', '#fff'], kuroda: ['tomoe', '#fff'], takenaka: ['kuyo3', '#fff'], hosokawa: ['kuyo', '#111'], kato: ['janome', '#fff'], tanaka: ['hidari', '#fff'], tsutsui: ['umebachi', '#fff'], ikoma: ['wa2', '#fff'], kanamori: ['umebachi', '#111'], furuta: ['mitsubiki', '#fff'], oda: ['mokko', '#111'], todo: ['mochi3', '#fff'], kyogoku: ['meyui', '#fff'], terazawa: ['hiki', '#fff'], ikeda: ['cho', '#fff'], asano: ['takanoha', '#fff'], yamauchi: ['kashiwa', '#fff'], arima: ['tomoe', '#111'] };
const AT = 8, TW = 256, THH = 384; // アトラス 8列
function crestAtlas(ids) {
  const rows = Math.ceil(ids.length / AT), cv = document.createElement('canvas'); cv.width = AT * TW; cv.height = rows * THH; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height);
  const T = 6.2832, font = (s) => `900 ${s}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif`;
  const disc = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, T); x.fill(); }, ring = (a, b, r, w) => { x.lineWidth = w; x.beginPath(); x.arc(a, b, r, 0, T); x.stroke(); }, cut = (f) => { x.save(); x.globalCompositeOperation = 'destination-out'; f(); x.restore(); };
  const petal = (n, r, f) => { for (let i = 0; i < n; i++) { x.save(); x.rotate(i / n * T); f(r); x.restore(); } }, leaf = (r, w) => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(w, -r * .3, w, -r * .8, 0, -r); x.bezierCurveTo(-w, -r * .8, -w, -r * .3, 0, 0); x.fill(); };
  const heart = (r) => { x.beginPath(); x.moveTo(0, -r * .12); x.bezierCurveTo(r * .75, -r * .15, r * .62, -r * .95, 0, -r); x.bezierCurveTo(-r * .62, -r * .95, -r * .75, -r * .15, 0, -r * .12); x.fill(); };
  const D = {
    txt6: () => { x.font = font(92); ['大', '一', '大', '万', '大', '吉'].forEach((c, i) => x.fillText(c, i < 3 ? 52 : -52, -108 + (i % 3) * 104)); }, jumonji: (r) => { ring(0, 0, r * .84, r * .2); x.fillRect(-r * .84, -r * .13, r * 1.68, r * .26); x.fillRect(-r * .13, -r * .84, r * .26, r * 1.68); },
    ji: () => { x.font = font(210); x.fillText('兒', 0, 4); }, hon: () => { x.font = font(210); x.fillText('本', 0, 4); }, cross: (r) => { ring(0, 0, r * .92, r * .1); x.fillRect(-r * .6, -r * .14, r * 1.2, r * .28); x.fillRect(-r * .14, -r * .75, r * .28, r * 1.5); },
    mitsuboshi: (r) => { x.fillRect(-r * .8, -r * .95, r * 1.6, r * .3); disc(0, -r * .18, r * .34); disc(-r * .42, r * .52, r * .34); disc(r * .42, r * .52, r * .34); }, kuyo: (r) => { disc(0, 0, r * .36); petal(8, r, () => disc(0, -r * .74, r * .2)); }, kuyo3: (r) => { disc(0, 0, r * .3); petal(6, r, () => disc(0, -r * .7, r * .26)); },
    janome: (r) => ring(0, 0, r * .62, r * .5), mochi3: (r) => [-1, 0, 1].forEach((i) => disc(0, i * r * 1.12, r * .47)), wa2: (r) => { ring(-r * .3, 0, r * .55, r * .16); ring(r * .3, 0, r * .55, r * .16); }, meyui: (r) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.lineWidth = r * .2; x.strokeRect(a * r * .45 - r * .29, b * r * .45 - r * .29, r * .58, r * .58); x.fillRect(a * r * .45 - r * .06, b * r * .45 - r * .06, r * .12, r * .12); } },
    kama: (r) => { x.lineWidth = r * .2; for (const s of [1, -1]) { x.save(); x.scale(s, 1); x.rotate(.62); x.fillRect(-r * .07, -r * .7, r * .14, r * 1.7); x.beginPath(); x.arc(-r * .2, -r * .62, r * .5, -.5, 1.9, true); x.stroke(); x.restore(); } }, aoi: (r) => { ring(0, 0, r * .93, r * .1); petal(3, r, () => { heart(r * .84); }); cut(() => { x.lineWidth = r * .035; petal(3, r, () => { for (const k of [-.5, -.25, 0, .25, .5]) { x.beginPath(); x.moveTo(0, -r * .18); x.quadraticCurveTo(k * r * .6, -r * .5, k * r * .75, -r * .78); x.stroke(); } }); }); },
    tomoe: (r) => petal(3, r, () => { x.beginPath(); x.arc(0, -r * .5, r * .33, 0, T); x.fill(); x.lineWidth = r * .2; x.beginPath(); x.arc(0, 0, r * .78, -1.35, .25); x.stroke(); }), yamamichi: () => { x.lineWidth = 34; for (const y of [-90, 0, 90]) { x.beginPath(); for (let i = 0; i <= 6; i++) x.lineTo(-150 + i * 50, y + (i % 2 ? -26 : 26)); x.stroke(); } }, band: () => { x.fillRect(-140, -150, 280, 70); x.fillRect(-140, 70, 280, 70); }, hiki: () => { x.fillRect(-140, -46, 280, 36); x.fillRect(-140, 14, 280, 36); }, mitsubiki: () => [-70, -14, 42].forEach((y) => x.fillRect(-140, y, 280, 30)),
    hishi: (r) => { x.save(); x.scale(1, .62); x.rotate(Math.PI / 4); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) x.fillRect(a * r * .42 - r * .36, b * r * .42 - r * .36, r * .72, r * .72); x.restore(); }, hanabishi: (r) => { petal(4, r, () => leaf(r * .92, r * .42)); cut(() => disc(0, 0, r * .16)); }, katabami: (r) => { petal(7, r, () => { heart(r * .8); }); cut(() => disc(0, 0, r * .12)); }, tachibana: (r) => { ring(0, 0, r * .93, r * .09); disc(0, -r * .1, r * .36); for (const s of [-1, 1]) { x.save(); x.translate(0, r * .55); x.rotate(s * 1.05); leaf(r * .85, r * .3); x.restore(); } x.fillRect(-r * .06, 0, r * .12, r * .7); },
    umebachi: (r) => { disc(0, 0, r * .2); petal(5, r, () => disc(0, -r * .58, r * .31)); }, mokko: (r) => { petal(5, r, () => disc(0, -r * .55, r * .4)); cut(() => petal(5, r, () => disc(0, -r * .55, r * .25))); petal(5, r, () => disc(0, -r * .52, r * .15)); disc(0, 0, r * .2); }, takanoha: (r) => { for (const s of [1, -1]) { x.save(); x.rotate(s * .72); x.fillRect(-r * .24, -r, r * .48, r * 1.5); cut(() => { x.fillRect(-r * .03, -r, r * .06, r * 1.9); for (let i = 0; i < 5; i++) { x.save(); x.translate(0, -r * .8 + i * r * .26); x.rotate(.7); x.fillRect(0, 0, r * .5, r * .05); x.restore(); } }); x.fillRect(-r * .04, r * .5, r * .08, r * .4); x.restore(); } }, kashiwa: (r) => petal(3, r, () => { leaf(r * .95, r * .52); cut(() => x.fillRect(-r * .025, -r * .85, r * .05, r * .8)); }), cho: (r) => { for (const s of [1, -1]) { x.save(); x.scale(s, 1); x.beginPath(); x.moveTo(r * .05, r * .2); x.bezierCurveTo(r * .3, -r * 1.1, r * 1.1, -r * .9, r * .82, -r * .1); x.bezierCurveTo(r * .75, r * .2, r * .4, r * .25, r * .05, r * .2); x.fill(); x.beginPath(); x.ellipse(r * .35, r * .48, r * .34, r * .24, .5, 0, T); x.fill(); x.lineWidth = r * .06; x.beginPath(); x.arc(r * .22, -r * .72, r * .2, 3.1, 5.6); x.stroke(); x.restore(); } x.beginPath(); x.ellipse(0, 0, r * .11, r * .5, 0, 0, T); x.fill(); },
    mitsuba: (r) => { petal(3, r, () => { x.save(); x.rotate(Math.PI); leaf(r * .9, r * .3); x.restore(); }); disc(0, 0, r * .2); }, tsuru: (r) => { for (const s of [1, -1]) { x.lineWidth = r * .16; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(0, 0, r * (.9 - i * .19), -1.2 + (s > 0 ? 0 : Math.PI + .8), .8 + (s > 0 ? 0 : Math.PI + .8)); x.stroke(); } } disc(0, -r * .3, r * .16); }, tachi: (r) => { x.lineWidth = r * .13; for (const y of [-.55, 0, .55]) { x.beginPath(); x.moveTo(-r * .85, y * r + r * .2); x.quadraticCurveTo(0, y * r - r * .35, r * .85, y * r + r * .2); x.stroke(); } }, hidari: (r) => D.tomoe(r),
  };
  ids.forEach((id, i) => { x.save(); x.beginPath(); x.rect((i % AT) * TW, Math.floor(i / AT) * THH, TW, THH); x.clip(); x.translate((i % AT + .5) * TW, (Math.floor(i / AT) + .5) * THH); x.fillStyle = x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; const k = CREST[id]?.[0]; if (k) D[k](['mochi3'].includes(k) ? 92 : 96); x.restore(); });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return [t, rows];
}

// ───────────────── 本体 ─────────────────
const cyl = (a, b, h, s = 6, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
// 大将の動きの位相を決める番号（姿は lords.js の WHO）
const LORDS = { ii: 0, ishida: 1, ieyasu: 2, honda: 3, kuroda: 4, fukushima: 5, otani: 6, kobayakawa: 7, shimazu: 8, ukita: 9, sakon: 10 };
const TYPES = ['yari', 'teppo', 'yumi', 'nimotsu', 'kiba', 'bushi', 'nob', 'taisho', 'uma', 'umafan'], IW = 1024, PW = 512;
const K = bake(), CL = K.id, F1 = (x) => x.toFixed(4);
// 殺陣の一覧：[名前, 向かい合う距離]。A が勝ち、B が倒れる
const DUETS = [['d0', 1.50], ['d1', 1.55], ['d2', 3.60], ['d3', 3.10], ['d4', 1.40], ['d5', 3.40], ['d6', 3.40], ['d7', 4.30], ['d8', 1.55]], ND = DUETS.length;
const SETS = ['yari', 'teppo', 'yumi', 'nimotsu', 'nob', 'kata', 'yc', 'kc']; // 移動の型。6 は馬
// 速さから使う歩様2つと混ぜ具合を決める。x:下の段 y:混ぜ具合（馬は 静止・常歩・速歩・駈歩・襲歩）
// 一人ずつの体：x 大きさ、y 幅と厚み。足が前後に動く長さも x*y 倍になるので、歩幅にも掛ける（掛けないと足が滑る）。
// 足音の時刻を出す agents.js の bodyK と 1 ビットも違わない値が要るので、GPU で答えの変わる sin は使わない
const BODYGLSL = 'vec2 bodyK(int ty,float seed){ if(ty>5) return vec2(1.); float a=fract(seed*331.),b=fract(seed*757.); return vec2((.95+.10*b)*(ty==4?1.:.965+.07*a),.93+.15*a); }';
const GAITGLSL = `
vec2 hgait(float v){ return v<1.?vec2(0.,smoothstep(.10,.55,v)):v<2.6?vec2(1.,smoothstep(1.65,2.05,v)):v<5.2?vec2(2.,smoothstep(3.7,4.4,v)):vec2(3.,smoothstep(6.0,6.9,v)); }`;
const CLIPGLSL = `
uniform sampler2D tClip; uniform vec4 uClip[${K.info.length}]; uniform vec3 uRest[${NB}];
const float LOCO[24]=float[24](${[0, 1, 2].flatMap((m) => SETS.map((k) => CL[k + ['Idle', 'Walk', 'Run'][m]])).map(F1).join(',')}); const float UPW=${F1(CL.yuWalk)},UPR=${F1(CL.yuRun)}; const float HL[5]=float[5](${['hIdle', 'hWalk', 'hTrot', 'hCant', 'hRun'].map((k) => F1(CL[k])).join(',')});
${GAITGLSL}
void samp(float clip,float t,int b,out vec4 q,out vec3 p){ vec4 c=uClip[int(clip+.5)]; float f=t/c.z; f=(c.w>.5?fract(f):clamp(f,0.,1.))*c.y; int i=min(int(f),int(c.y)-1),r=int(c.x)+i;
  #if LOD<3 // 影も、前後のコマの間を補う。補わないと影だけがコマ送りになり、長い旗や槍が一瞬だけ自分の影に入る
  float u=f-float(i); ivec2 e=ivec2((r&3)*${K.width}+b*2,r>>2),e2=ivec2(((r+1)&3)*${K.width}+b*2,(r+1)>>2),X=ivec2(1,0); vec4 a=texelFetch(tClip,e,0),d=texelFetch(tClip,e2,0); q=mix(a,d,u); p=mix(texelFetch(tClip,e+X,0).xyz,texelFetch(tClip,e2+X,0).xyz,u);
  #else
  ivec2 e=ivec2((r&3)*${K.width}+b*2,r>>2); q=texelFetch(tClip,e,0); p=texelFetch(tClip,e+ivec2(1,0),0).xyz;
  #endif
}
void lay(inout vec4 q,inout vec3 p,vec4 q2,vec3 p2,float w,int b){ if(b>=15&&b<=17&&abs(p.y-p2.y)>5.){ if(w>.5){q=q2;p=p2;} return; } q=mix(q,dot(q,q2)<0.?-q2:q2,w); p=mix(p,p2,w); }
// 歩調(ph)と速さ(v)で待機・歩き・走りを混ぜ、その上に技を重ねる
void bone(int b,vec4 s1,vec4 s2,float now,float seed,out vec4 q,out vec3 p){ int set=int(s2.w); float v=s1.z,w=s2.z; w*=w*(3.-2.*w); vec4 q2; vec3 p2;
  if(w<.999){ float ca,cb,k; if(set==6){ vec2 g=hgait(v); int i=int(g.x); ca=HL[i]; cb=HL[i+1]; k=g.y; } else { float kw=smoothstep(.08,.45,v),kr=smoothstep(1.6,2.35,v); if(kr>0.){ int e=set>6?set-1:set; ca=LOCO[8+e]; cb=LOCO[16+e]; k=kr; } else { int e=set>6?set-1:set; ca=LOCO[e]; cb=LOCO[8+e]; k=kw; } }
    float ia=set==6?HL[0]:LOCO[set>6?set-1:set]; if(k<.999) samp(ca,ca==ia?now*(.80+.4*seed)+seed*200.:s1.w*uClip[int(ca+.5)].z,b,q,p); else samp(cb,s1.w*uClip[int(cb+.5)].z,b,q,p); if(k>0.&&k<.999){ samp(cb,s1.w*uClip[int(cb+.5)].z,b,q2,p2); lay(q,p,q2,p2,k,b); }
    if(set==0&&s1.x>2.01&&v>.08){ float kw=smoothstep(.08,.45,v),kr=smoothstep(1.6,2.35,v); vec4 q3; vec3 p3; if(kr<1.){ samp(UPW,s1.w*uClip[int(UPW+.5)].z,b,q3,p3); if(kr>0.){ samp(UPR,s1.w*uClip[int(UPR+.5)].z,b,q2,p2); lay(q3,p3,q2,p2,kr,b); } } else samp(UPR,s1.w*uClip[int(UPR+.5)].z,b,q3,p3); lay(q,p,q3,p3,clamp((s1.x-2.)/.9,0.,1.)*(kr>0.?1.:kw),b); } // 槍をまだ立てている分
    if(w>0.){ samp(s2.x,s2.y,b,q2,p2); lay(q,p,q2,p2,w,b); } }
  else samp(s2.x,s2.y,b,q,p);
  q=normalize(q); }
vec3 qrot(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
`;
const NF = 48; // 細かい形で描く、倒れた兵の上限
const TROOP_VS = `
in vec3 color; in vec4 a0; in vec3 bn; in float iid;
#if defined(HERO)||defined(FUR)
uniform vec4 uFurI[8]; flat out float vfu; // 毛並みを重ねる馬：(番号, 濃さ)
#endif
#ifdef FUR
in vec4 fd; uniform float uFurK; out vec4 vfw;
#endif
#ifdef HERO
in vec3 m0,m1,m2,m3,m4,m5; flat out vec4 vH0,vH1; // 肌の人ごとの値
#endif
uniform sampler2D tLord; uniform float uKit; uniform sampler2D tInst,tClan,tP0,tP1,tP2,tQ0,tQ1,tQ2; uniform float uScale[10]; uniform float uAct,uActP,uTime,uPxW; uniform vec3 uCam; uniform vec2 uWind;
out vec3 vc,vn,vl,vwp; out vec2 vu; flat out vec4 vk; flat out vec3 vfc,vcc; flat out vec3 vm;
${CLIPGLSL}
vec2 rotY(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x+s*v.y,-s*v.x+c*v.y);}
float hash1(float n){return fract(sin(n)*43758.5453);}
${BODYGLSL}
vec4 qmul(vec4 a,vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz)); }
// 焼いた動きの上に、息・重心のふらつき・目配り・猫背や反り身の癖・力みの震えを一人ずつ違う調子で重ねる
struct Alive{ vec4 c; vec4 h; vec3 o; float on; };
Alive alive(vec4 s1,vec4 s2,float now,float seed,bool needHead){ Alive a; a.on=0.; a.c=a.h=vec4(0,0,0,1); a.o=vec3(0); 
  #if LOD<2 && !defined(FALLEN)
  int set=int(s2.w); float w=s2.z,oy=.86; vec3 o=vec3(0,set==6?1.70:.86,0); if(w>.5){ vec4 c=uClip[int(s2.x+.5)]; float f=s2.y/c.z; f=(c.w>.5?fract(f):clamp(f,0.,1.))*c.y; int r=int(c.x)+min(int(f),int(c.y)-1); o=texelFetch(tClip,ivec2((r&3)*${K.width}+1,r>>2),0).xyz; }
  float up=set==6?.6:smoothstep(.42,.72,o.y); a.o=o+vec3(0,.10,0); a.on=1.; float s=seed*61.,f1=.7+.5*fract(seed*7.1),tired=fract(seed*13.7),fight=w>.5||set>6?1.:0.; bool fine=w>.5&&(set==1||set==2);
  float br=sin(now*(fight>.5?3.2+1.8*tired:1.7+.8*tired)+s),k=up*(fine?.35:1.);
  float n1=sin(now*f1+s)+.5*sin(now*f1*2.3+s*1.7),n2=sin(now*f1*.83+s*2.1)+.5*sin(now*f1*1.9+s*.6),n3=sin(now*f1*1.17+s*3.3)+.5*sin(now*f1*2.7+s*1.1);
  float st=(tired-.35)*.17*(set==6?.5:1.); // 猫背〜反り身
  float ln=(fract(s2.w)-.5); vec3 e=vec3((st+br*(.012+.018*fight*tired)+n1*.022)*k+(set==6?0.:ln*.9)*up+br*.012*(1.-up), n2*.055*k, n3*(.028+.012*smoothstep(.3,1.5,s1.z))*k);
  e+=vec3(sin(now*41.+s),sin(now*37.+s*2.),0.)*.0035*fight*fract(seed*29.)*up;
  a.c=normalize(vec4(e*.5,1.));
  #if defined(DOT_ALIVE)
  if(!needHead)return a; // head turn never read by a non-head bone
  #endif
  float per=1.1+1.9*fract(seed*5.3),u=now/per+s,i=floor(u),g=smoothstep(0.,.16/per+.05,fract(u)); vec2 A=vec2(fract(sin(i*12.9+s)*4375.5),fract(sin(i*7.7+s)*7531.1)),B=vec2(fract(sin((i-1.)*12.9+s)*4375.5),fract(sin((i-1.)*7.7+s)*7531.1)),L=mix(B,A,g)-.5; L.x=sign(L.x)*L.x*L.x*2.2; float amp=(fine?.12:w>.5?.55:s1.z>1.8?.45:1.)*up;
  a.h=normalize(vec4(vec3(L.y*.30-st*.6-ln*.5,L.x*1.5,L.x*L.y*.5)*amp*.5,1.));
  #endif
  return a; }
void live(Alive a,int b,inout vec4 q,inout vec3 p){ if(a.on<.5||b<1||(b>8&&b<15)||b>17) return; if(b==2) q=qmul(a.h,q); p=a.o+qrot(a.c,p-a.o); q=qmul(a.c,q); }
bool liveBone(int b){ return b>=1 && (b<=8 || (b>=15 && b<=17)); }
float okiru(int b){ return b==0?.35:b<9||(b>14&&b<18)?.70:0.; } // 坂に立つ馬の上で、乗り手が体を起こす割合（腰・上体と腕と手の物・脚と馬）
vec3 place(vec3 v,vec3 nr,vec4 s1,vec4 s2,float now,float seed,out vec3 n2){ int b0=int(bn.x+.5),b1=int(bn.y+.5);
  #if defined(DOT_ALIVE) || defined(DOT_ONE_BONE)
  // Fully weighted second bones use that bone directly. Keep b0 for the rider slope rule below.
  int primary=b0; bool blend=bn.z>.002;
  #if defined(DOT_ONE_BONE)
  if(blend && bn.z==1.){primary=b1; blend=false;}
  #endif
  #if defined(DOT_ALIVE)
  Alive al;
  if(liveBone(primary)||(blend&&liveBone(b1))) al=alive(s1,s2,now,seed,primary==2||(blend&&b1==2));
  else {al.on=0.;al.c=al.h=vec4(0,0,0,1);al.o=vec3(0);}
  #else
  Alive al=alive(s1,s2,now,seed,true);
  #endif
  vec4 q;vec3 p;bone(primary,s1,s2,now,seed,q,p);live(al,primary,q,p); vec3 r=qrot(q,v-uRest[primary])+p;n2=qrot(q,nr);
  if(blend){bone(b1,s1,s2,now,seed,q,p);live(al,b1,q,p);r=mix(r,qrot(q,v-uRest[b1])+p,bn.z);n2=mix(n2,qrot(q,nr),bn.z);}
  #else
  Alive al=alive(s1,s2,now,seed,true); vec4 q; vec3 p; bone(b0,s1,s2,now,seed,q,p); live(al,b0,q,p); vec3 r=qrot(q,v-uRest[b0])+p; n2=qrot(q,nr);
  #if LOD<2
  if(bn.z>.002){ bone(b1,s1,s2,now,seed,q,p); live(al,b1,q,p); r=mix(r,qrot(q,v-uRest[b1])+p,bn.z); n2=mix(n2,qrot(q,nr),bn.z); }
  #endif
  #endif
  if(int(s2.w)==6){ float a=(fract(s2.w)-.5)*.9,c=cos(a),s=sin(a),kk=okiru(b0);
  #if LOD<2 || defined(DOT_ALIVE) || defined(DOT_ONE_BONE)
  if(bn.z>.002) kk=mix(kk,okiru(b1),bn.z); // 二つの骨に付く所は、その割合で起こす。一つ目の骨だけで決めると、坂で胸板と胴の段が離れる
  #endif
  if(kk>0.){ float u=-a*kk,cu=cos(u),su=sin(u); vec3 e=r-vec3(0,1.60,-.05); r=vec3(0,1.60,-.05)+vec3(e.x,cu*e.y+su*e.z,cu*e.z-su*e.y); n2.yz=vec2(cu*n2.y+su*n2.z,cu*n2.z-su*n2.y); } /* 坂では馬だけが傾き、乗り手は腰から起きる */ r.yz=vec2(c*r.y+s*r.z,c*r.z-s*r.y); n2.yz=vec2(c*n2.y+s*n2.z,c*n2.z-s*n2.y); a=s1.x-2.; c=cos(a); s=sin(a); r.xy=vec2(c*r.x-s*r.y,c*r.y+s*r.x); n2.xy=vec2(c*n2.x-s*n2.y,c*n2.y+s*n2.x); } // 坂と曲がりに合わせて傾く
  return r; }
uniform float uFlag;
#ifdef FALLEN
uniform sampler2D tFal; // 倒れた兵。一人に3つ：(x,y,z,向き) (動きの番号, 坂の傾き, 大きさ, 兵種) (具足の色, 個体の値)
#endif
void main(){
  #ifdef FALLEN
  int id=int(iid); vec4 p0=texelFetch(tFal,ivec2(0,id),0),f1=texelFetch(tFal,ivec2(1,id),0),f2=texelFetch(tFal,ivec2(2,id),0),p1=vec4(1,1,0,0),p2=vec4(f1.x,8.,1.,.5),t0=p0,c0=vec4(f2.rgb,1),c1=vec4(.12,.05,.03,1),c2=vec4(0); int type=int(f1.w+.5); float seed=f2.w;
  gl_Position=vec4(0,0,-9,1); vCur=vPrv=vec4(1); vc=vn=vl=vec3(0); vu=vec2(0); vk=vec4(0); vfc=vcc=vm=vec3(0); vec4 t1=vec4(0);
  #else
  int id=int(iid); ivec2 pi=ivec2(id%${PW},id/${PW}); vec4 p0=texelFetch(tP0,pi,0),p1=texelFetch(tP1,pi,0),p2=texelFetch(tP2,pi,0);
  gl_Position=vec4(0,0,-9,1); vCur=vPrv=vec4(1); vc=vn=vl=vec3(0); vu=vec2(0); vk=vec4(0); vfc=vcc=vm=vec3(0); if(p1.x<=0.) return;
  ivec2 ii=ivec2((id*2)%${IW},(id*2)/${IW}); vec4 t0=texelFetch(tInst,ii,0),t1=texelFetch(tInst,ii+ivec2(1,0),0); int clan=int(t1.z)/16,type=int(t1.z)%16; float seed=t1.w;
  vec4 c0=texelFetch(tClan,ivec2(0,clan),0),c1=texelFetch(tClan,ivec2(1,clan),0),c2=texelFetch(tClan,ivec2(2,clan),0);
  #endif
  float h1=hash1(seed*91.7),h2=hash1(seed*37.3),dist=distance(uCam,p0.xyz);
  #ifdef FALLEN
  h1=.47+.22*fract(seed*7.3); h2=.47+.33*fract(seed*3.7); // 布の色は、離れた時の粗い形と同じ系統にそろえる
  #endif
  int bi=int(bn.x+.5),kind=int(a0.z+.5); vec3 p=position,n=normal;
  #ifdef SHADOW
  if(kind==2||kind==38) return; // 面頬と髭。寄りの武将の素顔には無い物・隙間の無い塊なので、影にすると口の下が黒くつぶれる
  #endif
  #if defined(HERO)||defined(FUR)
  vfu=0.; if(bi>=18&&bi<=33) for(int i=0;i<8;i++) if(uFurI[i].x==float(id)) vfu=uFurI[i].y; // 馬の骨に付く面だけ。陣羽織はたてがみと同じ材質の印を持つので、乗り手の物を巻き込まない
  #endif
  #ifdef FUR
  vfw=vec4(0); if(vfu<=0.) return; bool hair=a0.w>.14; float fh=1.;
  if(hair){ float go=min(p1.z/5.,1.),w=fd.w,s=p1.w*6.283+position.z*2.5; p+=vec3(sin(uTime*1.9+seed*40.+position.z*7.+position.x*9.)*(.018+.03*go)+.012*sin(uTime*5.3+position.z*23.+seed*9.),(.05+.055*sin(s))*go,-(.10+.045*sin(s+1.3))*go)*w; } // たてがみと尾は、風と足並みに遅れてなびく
  else { fh=(floor(fract(iid)*64.+.5)+1.)/uFurK; float L=fd.w*vfu; p+=n*L*fh*(.92-.42*fh)+fd.xyz*L*1.9*fh*sqrt(fh); }
  #endif
  // 大将の人ごとの表：威糸（色, 詰まり）／ 塗り（色, 印 1槍 2兜なし 4羽織なし）／ 袖（色, 遠くの前立）／ 錣の別色 ／ 羽織
  vec4 l0=vec4(0),l1=l0,l2=l0,l3=l0,l4=l0; if(type==7){ int li=int(-t1.x+.5)-1; l0=texelFetch(tLord,ivec2(0,li),0); l1=texelFetch(tLord,ivec2(1,li),0); l2=texelFetch(tLord,ivec2(2,li),0); l3=texelFetch(tLord,ivec2(3,li),0); l4=texelFetch(tLord,ivec2(4,li),0);
    int vr=int(l2.w+.5),lf=int(l1.w+.5); bool kit=LOD<2&&uKit>.5; /* 近くと中ほどは lords.js の部品が頭と羽織を受け持つ */ if(kind>=10&&kind<=21&&(kit||kind-10!=vr)) return; if(kind==26&&(kit||vr==6||(lf&2)!=0)) return; if(kind==27&&(kit||(lf&4)!=0)) return; if(bi==15&&kind!=28&&kit&&(lf&1)==0) return; }
  #ifdef HERO
  vH0=vec4(1,1,1,0); vH1=vec4(0,0,1,1); if(type==7){ int li=int(-t1.x+.5)-1; vH0=texelFetch(tLord,ivec2(5,li),0); vH1=texelFetch(tLord,ivec2(6,li),0); }
  { int bd=h2<.30?0:h2<.55?1:h2<.85?3:7; if((kind==2&&(bd&1)==0)||(kind==22&&(bd&2)==0)||(kind==23&&(bd&4)==0)) return;
    vec4 fw=vec4(max(0.,h1*1.5-.45),(hash1(seed*61.3)-.45)*.9,(hash1(seed*17.9)-.25)*1.1,(hash1(seed*43.7)-.35)*.9); bool alv=p1.x>0.; float fight=type<7&&(p2.z>.5||p2.w>7.)?1.:0.,yell=fight*smoothstep(.45,.80,sin(uAct*(.8+h1)+seed*50.)),bl=fract(uAct/(2.4+2.2*h1)+seed*9.); yell=max(yell,.22*fight);
    #ifdef FALLEN
    yell=.12; // 口はわずかに開き、目は閉じる
    #endif
    if(type==7&&p2.z>.5) yell=.22*max(0.,sin(uAct*9.)*sin(uAct*2.3+1.)); /* 台詞の身振りの間だけ口を動かす */ p+=m0*fw.x+m1*fw.y+m2*fw.z+m4*yell; float bk=(1.-smoothstep(0.,.035,abs(bl-.05)))*(1.-yell);
    #ifdef FALLEN
    bk=1.;
    #endif
    p+=m5*bk; if(type==7) n=normalize(n+m3*bk*2.); else p+=m3*fw.w; } // 武将の m3 は、まぶたを閉じた時の法線との差
  #endif
  #ifdef FALLEN
  if(kind==5||a0.y>.5||(bi==15&&type!=1)) return; // 旗と、手から離れた槍は描かない（粗い形と同じ）
  #endif
  if(type<6&&(kind==5||a0.y>.5)){ float hf=hash1(seed*151.3),near=type==4?.80:type==5?.85:.13,fr=uFlag<.5?0.:uFlag>1.5?1.5:mix(near,type==4||type==5?1.4:.72,smoothstep(90.,340.,dist)),k=smoothstep(0.,.10,fr-hf); if(k<=0.) return; vec3 an=vec3(0,1.35,-.185); p=an+(p-an)*k; }
  if(bi==15&&a0.w>.4){ float k=clamp(uPxW*dist*.62/.018,1.,5.); p.xz*=k; }
  if(a0.x>.5&&bi<9&&type!=7) p.xz*=.985+.05*h2; // 具足の厚みの個体差
  if(kind==3&&a0.y>.5){ bool big=type>=6; float fx=uv.x,g=.55+.45*sin(uTime*.6+t0.x*.1+p0.x*.02),sz=type==6?1.6:type>=7?2.4:.62,t=uTime*(big?3.6:5.6)+seed*50.,w1=sin(t+uv.x*4.5+uv.y*(big?7.:2.6)),w2=sin(t*1.7+uv.x*8.-uv.y*4.),A=(big?(.35+.65*(1.-uv.y)):1.)*fx*g; p.z+=(w1*.20+w2*.07)*A*sz-fx*min(p1.z,3.)*.10*sz; p.x+=fx*fx*.07*sz*g; n=normalize(n+vec3(cos(t+uv.x*4.5+uv.y*3.)*.62*fx*g,-.25*cos(t+uv.y*5.)*fx,0.)*sign(n.z+1e-4)); }
  else if(kind==3||kind==32) p+=normal*sin(uTime*3.+position.y*21.+seed*40.+position.x*17.)*.004*(1.+min(p1.z,3.));
  #ifdef SHADOW
  if(kind==4&&position.y>.85) p-=normal*.042*smoothstep(.85,1.,position.y); // 影は粗い体で落とす。近景の体のくぼみに影の殻が突き出ないよう、少し痩せさせる
  #endif
  vec2 bdy=bodyK(type,seed); float S=uScale[type]*bdy.x; vec3 nn,bw=vec3(bdy.y,1.,bdy.y);
  #ifdef FALLEN
  S=f1.z; bw=vec3(1.);
  #endif
  vec3 lp=place(p,n,p1,p2,uAct,seed,nn); lp*=S*bw;
  #ifdef FALLEN
  lp.y+=.02*S;
  #endif
  vec2 w=rotY(lp.xz,p0.w); nn.xz=rotY(nn.xz,p0.w);
  #ifdef FALLEN
  { float c=cos(f1.y),s=sin(f1.y); vec2 a=vec2(c*lp.y-s*w.y,s*lp.y+c*w.y); lp.y=a.x; w.y=a.y; nn.yz=vec2(c*nn.y-s*nn.z,s*nn.y+c*nn.z); } // 坂に合わせて傾ける
  #endif
  vec3 W=vec3(p0.x+w.x,p0.y+lp.y,p0.z+w.y),PW=W;
  #if LOD<2 && !defined(SHADOW) && !defined(FALLEN)
  { vec4 q0=texelFetch(tQ0,pi,0),q1=texelFetch(tQ1,pi,0),q2=texelFetch(tQ2,pi,0); if(q1.x>0.&&distance(q0.xz,p0.xz)<4.&&abs(q2.x-p2.x)<.5){ vec3 dn; vec3 lq=place(p,n,q1,q2,uActP,seed,dn)*S*bw; vec2 v=rotY(lq.xz,q0.w); PW=vec3(q0.x+v.x,q0.y+lq.y,q0.z+v.y); if(distance(PW,W)>3.)PW=W; } }
  #endif
  float v=1.+(h1-.5)*.4; vec3 arm=c0.rgb*v; if(c0.a<.5){ arm=mix(arm,h2<.34?vec3(.030,.034,.055):h2<.62?vec3(.075,.030,.020):vec3(.045,.036,.028),.62)*v; } if(type==5||type==4) arm*=1.25; if(type==7) arm=l1.rgb;
  #ifdef FALLEN
  arm=f2.rgb;
  #endif
  vc=color; if(a0.x>.5) vc*=arm; else if(kind==27) vc=l4.rgb; else if(kind==32||kind==36) vc=l2.rgb; else if(kind==35) vc*=l0.rgb; else if(kind==37) vc*=l3.rgb;
  #ifdef HERO
  else if(kind==22||kind==23||kind==2) vc=mix(vc,vec3(.42,.40,.37),smoothstep(.80,1.,h1)*.6*(.5+.5*hash1(position.x*911.+position.y*377.)));
  #endif
  else if(kind==6) vc=c1.rgb*.92; else if(kind==7) vc=c2.rgb; else if(kind==1) vc*=mix(vec3(.62,.56,.52),vec3(1.05,1.,.95),h1); else if(kind==2){ if(h2<.45&&LOD>=0) vc=vec3(.482,.254,.125)*mix(vec3(.62,.56,.52),vec3(1.05,1.,.95),h1); } else if(kind==3&&a0.y<.5&&color.r<.1) vc*=(h1<.46?vec3(.55,.80,1.45):h1<.70?vec3(.95,.92,.80):h1<.88?vec3(1.35,1.05,.62):vec3(2.5,2.35,1.75))*(.65+.7*h2);
  else if(kind==4&&color.r>.03){ float hc=hash1(seed*53.1); vc=hc>.90?vec3(.36,.33,.28):mix(vec3(.022,.014,.011),vec3(.125,.052,.022),smoothstep(.1,.8,hc)); vc*=mix(1.,.35,smoothstep(.55,.2,position.y)); if(hash1(seed*17.)>.7&&position.x>0.) vc=mix(vc,vec3(.34,.31,.26),smoothstep(.40,.27,position.y+.05*sin(position.z*40.+position.x*31.)));
  vc*=clamp(color.r/.1046,.3,1.2);
  #if defined(HERO)||defined(FUR)
  if(a0.w>.105&&hash1(seed*23.)>.62) vc=mix(vc,vec3(.60,.56,.49),smoothstep(.030,.018,abs(position.x)+.006*sin(position.y*90.))*smoothstep(1.70,1.76,position.y)*smoothstep(0.,.45,normal.z)); // 額から鼻へ流れる白
  #endif
  }
  if(type==7&&a0.w>.225&&a0.w<.42&&a0.y<.5) vc*=mix(vec3(1.),texelFetch(tLord,ivec2(5,int(-t1.x+.5)-1),0).rgb,uHito.x); // 地の色は、遠くの粗い体でも同じにする
  #ifdef FALLEN
  if(kind==6) vc=vec3(.55,.52,.45); // 袖印は生成りの白布。家の色は記録に無い
  #endif
  float ex=p1.y;
  #ifndef SHADOW
  ex*=smoothstep(.55,1.25,distance(uCam,W));
  #ifdef FUR
  { vec3 d2; vec3 q=place(p+fd.xyz*.02,n,p1,p2,uAct,seed,d2)*S*bw-lp; q.xz=rotY(q.xz,p0.w); vfw=vec4(q/max(length(q),1e-5)*max(.1,min(1.,fd.w*85.)),fh); } // 向きの長さに毛足の長さを入れて渡す
  #else
  { float fq=fract(iid); if(fq>.01){ if(fq<.499) ex=min(ex,fq*2.); else if(ex>.99) ex=-(fq-.5)*2.-.001; } } // 段の替わり目：二つの段を網目で互い違いに重ね、少しずつ入れ替える
  #endif
  #endif
  vn=nn; vl=position; vu=uv; vk=vec4(a0.y,a0.w,c2.w,ex); vfc=c1.rgb*(.92+.16*h1); vcc=c2.rgb; vm=vec3(seed,float(type),step(.5,a0.x)); if(type==7){ vfc=kind==33?l3.rgb:l0.rgb; vcc=vec3(kind==33?.5:kind==34?0.:l0.w,0.,0.); } 
  #if defined(HERO)||defined(FUR)
  vwp=W-uCam;
  #endif
  emit(W,PW);
}`;
const TROOP_FS = `
#ifdef FALLEN
#define MONZ -9. /* 倒れた兵の記録には家の別が無いので、紋は描かない */
#else
#define MONZ 0.
#endif
#if defined(HERO)||defined(FUR)
flat in float vfu;
#endif
#ifdef HERO
flat in vec4 vH0,vH1; uniform sampler2D tHada;
#define HBAN vH0.w
#else
#define HBAN 0.
#endif
in vec3 vc,vn,vl,vwp; in vec2 vu; flat in vec4 vk; flat in vec3 vfc,vcc; flat in vec3 vm; uniform sampler2D tCrest,tGrain; uniform vec2 uCrestN; uniform float uFrame,uPxW; uniform vec3 uCam;
#ifdef FUR
in vec4 vfw; uniform float uFurK;
vec4 cellR(vec2 c){ uvec2 u=uvec2(ivec2(c)+40000); uint k=u.x*1597334677u^u.y*3812015801u; k=(k^(k>>16))*73244475u; k=(k^(k>>16))*73244475u; k^=k>>16; return vec4(k&255u,(k>>8)&255u,(k>>16)&255u,k>>24)/255.; }
// 毛一本の法線：流れに直交する輪の上で、毛ごとに少しずつ向きを変える。艶が流れを横切る帯になる
vec3 hairN(vec3 n,vec3 t,float r,float w){ n=normalize(n-t*dot(n,t)*.92); return normalize(n*cos(r*w)+cross(t,n)*sin(r*w)); }
#endif
// 高さ（m）の変わり方から法線を傾ける
vec3 bumpN(vec3 n,float h){ vec3 a=dFdx(vwp),b=dFdy(vwp),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); if(abs(d)<1e-13) return n; return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }
float hG(float a,float b,float c){ a=(a-b)/c; return exp(-a*a); }
// 毛穴：約1.2mm 間隔の升に一つずつ、ずらして置く。q は mm
float poreH(vec2 q){ q/=1.2; vec2 i=floor(q),f=q-i; float h=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=hash22(i+g+71.),d=g+.15+.7*r-f; h=max(h,smoothstep(.34,.04,length(d*vec2(1.25,.9)))*(.35+.65*fract(r.x*7.3))); } return h; }
void main(){ float cls=0.; float dq=ign(gl_FragCoord.xy,uFrame); if(vk.w<0.){ if(dq<-vk.w) discard; } else if(vk.w<.999&&vk.w<=dq) discard; vec3 n=normalize(vn); if(!gl_FrontFacing)n=-n; vec3 c=vc; float ro=.88,me=0.,tr=0.;
  #ifdef FUR
  float fh=vfw.w,fl=length(vfw.xyz); vec3 ft=vfw.xyz/max(fl,1e-4); vec4 fr;
  if(vk.y>.14){ // 毛束の板：細い毛を縦に並べる
    float x=vu.x*24.,v=vu.y,cx=floor(x); fr=cellR(vec2(cx,floor(vu.x))); float w=mix(.52,.15,v*sqrt(v)),q=abs(fract(x)-.5+(fr.x-.5)*.3+.10*sin(v*9.+fr.y*6.)),fx=fwidth(x),a=mix(smoothstep(w,w*.55,q),min(1.,w*1.9),sat(fx*1.2-.35)); float e=fract(vu.x)*2.-1.; a*=smoothstep(1.,.80,abs(e)*(.8+.4*v))*smoothstep(0.,-.12,v-(.62+.38*fr.z)); if(a*vfu<=dq) discard;
    c*=(.7+1.1*fr.w)*(.65+.6*v); c+=vec3(.010,.006,.003)*fr.y*v; n=hairN(n,ft,fr.x-.5,1.2); ro=.50+.14*fr.y; tr=.35; gbuf(c,n,ro,0.,tr,0.); return; }
  { vec2 q=vu*vec2(460.,170.); vec2 cc=floor(q); fr=cellR(cc); vec2 f2=fract(q)-.5-(fr.xy-.5)*.45; float fp=max(length(dFdx(q)),length(dFdy(q))),cl=mix(.5,texture(tGrain,vu*5.3).b,fl),len=(.50+.50*fr.z)*(.62+.75*cl),k=fh/len,r=.66*sqrt(max(0.,1.-k)),a=mix(1.-smoothstep(r*.72,r,length(f2)),pow(max(0.,1.-fh/(.55+.55*cl)),.9),smoothstep(.55,1.5,fp)); if(fh>1.5/uFurK&&a<=fract(dq+fh*7.31)) discard; if(vfu<.999&&vfu<=dq) discard; }
  #endif
  #if defined(HERO)||defined(FUR)
  bool lord=vm.y>6.5&&vm.y<7.5; float gl=vk.y;
  #ifdef HERO
  if(vfu>0.&&gl>.14&&gl<.16){ if(vfu>dq) discard; gl=0.; } // 毛束に替わる馬の、元のたてがみと尾
  #endif
  if(vk.x<.5&&gl>.05&&gl<.62&&abs(gl-.5)>.02){
    if(gl>.55){ // 札と威糸。大将は毛引、士分は素懸、足軽は塗りの板
      float x=vu.x,y=vu.y,fx=fwidth(x),q=fract(x)-.5,fad=1.-sat(fx*1.5); if(lord) c*=.75; vec3 lac=lord?vfc:mix(vfc,vec3(.10,.03,.02),.35); c*=(.80+.24*cos(q*6.283)*fad)*mix(.42,1.,smoothstep(.0,.30,y)); ro=lord?.52:.30; float cov=smoothstep(.02,.08,y)*smoothstep(.84,.76,y),m=0.,sh=1.;
      if(lord&&vcc.x<.65){ /* 素懸：二筋ずつ間をあけて威す */ float P=mix(9.,4.,vcc.x*1.5),z=abs(abs(fract(x/P)-.5)-.5/P)*P; m=step(.02,vcc.x)*mix(1.6/P*cov,smoothstep(.42,.30,z)*cov,1.-sat(fx*.8)); sh=(.62+.46*cos(min(z,.5)*3.4))*(1.+.34*sin((y*22.+z*6.*sign(fract(x/P)-.5))*3.14159)*fad); }
      else if(lord){ m=smoothstep(.47,.38,abs(q))*cov; m=mix(.82*cov,m,fad); sh=(.62+.50*cos(q*3.3))*(.86+.14*sin((y*26.+abs(q)*7.)*3.14)*fad); sh=mix(.86,sh,fad); }
      else if(vm.y>3.5){ float z=abs(abs(fract(x/7.)-.5)-.085)*7.; m=smoothstep(.44,.32,z)*cov*(1.-sat(fx*.8)); sh=.75+.3*cos(z*3.); }
      if(lord) me=.38*(1.-m); c=mix(c,lac*sh,m); ro=mix(ro,.82,m); c*=1.+.5*smoothstep(.90,.99,y)*(1.-m); }
    else if(gl>.42){ ro=.10; if(uHada2.y>0.&&vl.y<1.60&&vl.y>1.50&&vl.z>.04){ vec2 q=vec2(abs(vl.x)-.0317,vl.y-1.545); float r=length(q); float ly=vm.y>6.5&&vm.y<7.5?1.:0.; n=bumpN(n,(1.-ly)*uHada2.y*.0019*max(0.,1.-r*r/.0000436)*(1.-sat(length(dFdx(vwp))/.0025))); float up=mix(smoothstep(-.0005,.0062,q.y),smoothstep(-.007,.013,q.y)*.6,ly); c*=mix(vec3(1.),vec3(.52,.46,.46),up*uHada2.y); c*=mix(vec3(1.),vec3(1.,.80,.76),smoothstep(.0065,.0125,abs(q.x))*uHada2.y*(1.-.6*ly)); c*=mix(1.,mix(.72,.86,ly),uHada2.y); ro=mix(.10,.075,uHada2.y); } }
    else if(gl>.225){ cls=2.; float g=texture(tGrain,vl.xy*17.+vl.z*9.).g,h=texture(tGrain,(uHada2.x>.5?vec2(vl.y>1.40?atan(vl.x,vl.z+.03)*.098:vl.x+vl.z,vl.y):vl.xy)*3.1+vm.x*5.).b; /* 横顔で横すじに伸びないよう、頭は円筒に沿って貼る */ c*=mix(1.,(.90+.18*g)*(.90+.20*h)*mix(1.,.985,uHada.w),1.-.75*uHada.w)*mix(1.,.98,uHada.w); c=mix(c,c*vec3(.62,.52,.44),(.45-.38*uHada.w)*smoothstep(.52,.75,texture(tGrain,vl.xz*2.3+vm.x*3.).b)*(lord?.3:1.)); ro=(lord?.60:.50)-.10*g; { float po=texture(tGrain,vl.xy*41.+vl.z*37.).r,wr=texture(tGrain,vec2(vl.x*9.,vl.y*31.)+vl.z*7.).g,oil=smoothstep(.055,.0,abs(vl.x))*smoothstep(1.50,1.54,vl.y); wr=mix(wr,.5,uHada2.x); n=bumpN(n,((po*.00034+wr*.00046)*(1.-uHada2.x)+h*.0012*(1.-(lord?1.:.30)*uHada2.x))*(1.-sat(length(dFdx(vwp))/.0030))); ro=mix(ro+.05,.40,oil*.7)+.10*(po-.5); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86); c*=mix(vec3(.97,1.,1.02),mix(vec3(1.10,.94,.92),vec3(.985,1.,1.01),uHada.w),smoothstep(.40,.75,h))*(.93+.14*wr); } 
      { // 部位ごとの艶・毛穴・色・厚み。vl は骨を動かす前の体の座標（m、実寸）
        float X=abs(vl.x),Y=vl.y,Z=vl.z,lp=max(length(dFdx(vl)),length(dFdy(vl)))*1000.; bool hd=Y>1.425&&length(vl-vec3(0.,1.54,-.01))<.155; float fr=hd?smoothstep(.02,.06,Z):0.,po=texture(tGrain,vl.xy*41.+vl.z*37.).r,lo=.5+.25*(sin(vl.x*83.+2.*sin(vl.y*61.)+vm.x*40.)+sin(vl.y*97.+vl.z*71.+1.7*sin(vl.x*53.))); /* 数cmのまだら */
        float nose=fr*hG(X,0.,.015)*smoothstep(1.492,1.500,Y)*smoothstep(1.552,1.530,Y),brow=fr*smoothstep(1.566,1.580,Y)*smoothstep(.064,.030,X),chin=fr*hG(X,0.,.018)*hG(Y,1.449,.011),cheek=fr*hG(X,.046,.018)*hG(Y,1.508,.017),lip,ear; if(lord){ lip=hd?sat(vu.x):0.; ear=hd?sat(-vu.x):0.; } else { lip=fr*step(1.466,Y)*step(Y,1.487)*smoothstep(.026,.021,X)*step(.075,Z); ear=hd?smoothstep(.0800,.0850,X)*smoothstep(1.482,1.492,Y)*smoothstep(1.578,1.568,Y):0.; } float eyeb=fr*hG(X,.031,.017)*hG(Y,1.5275,.0055);
        // 人ごと：肖像から光を割り戻した図（色むら・しみ・しわ）。hC は図の効く範囲
        float hC=0.; vec4 hV=vec4(0.,0.,1.,1.); vec3 hR=vec3(1.);
        #ifdef HERO
        if(lord){ hV=mix(vec4(0.,0.,1.,1.),vH1,uHito.yzww); float hL=length(vl-vec3(0.,1.54,-.01)); if(Y>1.402&&hL<.18&&vH0.w>.5&&Z>-.03){ float az=atan(vl.x,vl.z+.03)*57.29578,s=vH0.w-1.; vec2 q=vec2((az+80.)/160.,(1.66-Y)/.26); hC=smoothstep(80.,70.,abs(az))*smoothstep(1.403,1.426,Y)*smoothstep(.180,.158,hL)*smoothstep(1.655,1.63,Y)*step(.5,hV.x*9.); q=(vec2(mod(s,5.),floor(s/5.))+clamp(q,.004,.996))/vec2(5.,4.); vec3 e=texture(tHada,q).rgb; hR=mix(vec3(1.),4.*e*e,hC*hV.x);
          vec3 e2=texture(tHada,q,1.6).rgb; /* 約2mm より細かい筆目は凹凸にしない */ n=bumpN(n,(dot(e2,vec3(.35,.5,.15))-.5)*.0030*hV.y*hC*(1.-sat(lp/1.6))); } }
        #endif
        // 艶：額・鼻筋・顎の先は皮脂、頬は控えめ、唇は濡れ。汗は低い周波数の切れ間にだけ
        float oil=max(max(max(nose*.95,brow*.75),chin*.45),cheek*.5*hC)*(.55+.9*g)*hV.w,swt=(brow+nose*.6+cheek*.35)*smoothstep(.56,.72,lo); float r2=(hd?.60:.62)+.05*cheek-.17*oil-.12*swt-.18*lip+.10*(g-.5); ro=mix(ro,clamp(r2,.30,.80),uHada.z);
        // 毛穴と皮膚の溝。画素より細かくなったら、傾きのばらつきを粗さへ移す
        float pd=(hd?.35+.65*max(nose,cheek)+.2*brow:.35)*(1.-lip)*hV.z*(1.-.75*eyeb)*(lord?.62:1.),pw=1.-smoothstep(.18,.55,lp); vec2 pq=hd?vec2(atan(vl.x,vl.z+.03)*98.,Y*1000.):vec2((X+Z)*900.,(Y+Z*.4)*1000.);
        if(pw*uHada2.x>.01){ float hh=-poreH(pq)*pd*.000078; hh+=(texture(tGrain,pq*vec2(.021,.034)).r-.5)*.00010*hV.z*(lord?.6*(1.-.75*eyeb):1.)+lip*sin(vl.x*3300.+2.*sin(vl.x*900.))*.000045; n=bumpN(n,hh*uHada2.x*pw*1.6); } ro=mix(ro,pow(pow(ro,4.)+.020*pd*(1.-pw),.25),uHada2.x);
        // 色：頬・鼻先・耳の血色、目の下、髭剃り跡、日焼け。明るさはほぼ変えず、色相だけを低い周波数で動かす
        float red=max(lord&&hd?sat(-vu.y)*.45:max(cheek*.75,fr*hG(X,0.,.016)*hG(Y,1.507,.013)*.85),ear*.9)*(.65+.7*lo),jaw=lord?(hd?sat(vu.y):0.):hd?smoothstep(1.502,1.480,Y-.02*smoothstep(.05,.075,X))*smoothstep(1.422,1.438,Y)*smoothstep(-.005,.012,Z)*(1.-lip):0.,tan1=(lord?.4:1.)*fr*smoothstep(1.500,1.560,Y)*(1.-eyeb);
        vec3 k=mix(vec3(1.),vec3(1.06,.92,.92),red*.6*(1.-hC)*(lord?smoothstep(1.425,1.442,Y):1.)); k*=mix(vec3(1.),vec3(.88,.84,.92),eyeb*.55*(1.-hC)); k*=mix(vec3(1.),vec3(.86,.93,.99),jaw*.42*(1.-hC)*(lord?smoothstep(1.425,1.442,Y):1.)); k*=mix(vec3(1.02,1.01,1.),vec3(.95,.90,.84),tan1*.6*(1.-hC)); k*=mix(vec3(1.03,.99,.97),vec3(.97,1.,1.02),mix(lo,.5,hC)); k*=lord?vec3(1.03,.93,.76):vec3(.96,.87,.74); c*=mix(vec3(1.),k,uHada.w);
        c*=hR;


        // 厚み(mm)。頭の三角形へ光線を飛ばして測った値（耳 4.5〜8、小鼻 4〜6）に合わせる。指は面の曲がりから
        float th=40.; if(ear>0.) th=mix(40.,mix(8.5,4.8,smoothstep(.083,.090,X)),smoothstep(.15,.7,ear)); float ala=fr*hG(X,.0145,.0065)*hG(Y,1.496,.006); th=min(th,mix(40.,11.,smoothstep(.25,.8,ala)));
        if(!hd){ vec3 vnn=normalize(vn); float cu=length(dFdx(vnn))/max(length(dFdx(vl))*1000.,1e-4); th=min(th,clamp(2./max(cu,.02),9.,40.)); } me=th/40.; } }
    else if(gl<.125){ float g=texture(tGrain,vec2(vu.x*34.,vu.y*3.2)).g,h=texture(tGrain,vl.zy*2.1+vm.x*5.).b,q=texture(tGrain,vec2(vu.x*90.,vu.y*9.)).r,fd=1.-sat(fwidth(vu.x)*60.); c*=(1.+(.20*(g-.5)+.12*(q-.5))*fd)*(.86+.28*h); n=normalize(n+vec3(q-.5,g-.5,g-q)*.06*fd); ro=.46+.16*g; tr=.12;
      #if defined(HERO)||defined(FUR)
      // 連銭（丸いまだら）、腹と脚の泥はね、鞍の前と胸の汗、皮膚の細かな起伏
      float br=smoothstep(.10,.30,dot(c,vec3(.33))),d1=texture(tGrain,vl.zy*1.15+vm.x*3.).b,d2=texture(tGrain,vl.zy*4.3+vl.x*1.7+vm.x).b,d3=texture(tGrain,vl.zy*9.7+vl.x*4.).g,e=.004; float tor=smoothstep(.72,1.,vl.y);
      c*=mix(1.,mix(.62,1.12,smoothstep(.34,.60,d2*.75+d1*.25)),br*tor*smoothstep(1.75,1.35,vl.y)*.8);
      float mud=smoothstep(.95,.20,vl.y+(d2-.5)*.7)*smoothstep(.38,.62,d3*.55+d1*.45); c=mix(c,vec3(.105,.074,.046),mud*.72);
      float swt=smoothstep(.30,.0,length((vl.zy-vec2(.52,1.22))*vec2(.9,1.))-.10+(d1-.5)*.35)*smoothstep(.30,.65,d2+.15); c*=1.-.34*swt; ro=mix(ro,.38,swt*.7);
      vec2 gg=vec2(texture(tGrain,(vl.zy+vec2(e*4.,0.))*2.6).b-texture(tGrain,(vl.zy-vec2(e*4.,0.))*2.6).b,texture(tGrain,(vl.zy+vec2(0.,e*4.))*2.6).b-texture(tGrain,(vl.zy-vec2(0.,e*4.))*2.6).b); n=normalize(n+vec3(0.,gg.y,gg.x)*.55*tor);
      #endif
      #ifdef FUR
      { float cl=mix(.5,texture(tGrain,vu*5.3).b,fl); c*=mix(mix(.88,.66,fl),1.07,fh)*(.90+.20*fr.w)*(.88+.24*cl); c=mix(c,c*vec3(1.20,1.14,1.04)+.002,fh*fh*.4); n=hairN(n,ft,fr.x-.5,.62*fl); ro=mix(ro,.50+.14*fr.y,.75); tr=.10+.25*fh*fh; } // 根元は暗く、先は日に焼けて明るい
      #else
      c*=1.-.45*vfu;
      #endif
    } // 毛並み
    else if(gl>.175){ float w=abs(fract(vu.x+.5*floor(vu.y))-.5)+abs(fract(vu.y)-.5); c=mix(c,c*vec3(.45,.22,.16),smoothstep(.36,.30,w)*smoothstep(.10,.16,w)); ro=.7; tr=.2; }
    else { float w=texture(tGrain,vl.xy*vec2(9.,14.)).g; c*=.80+.34*w; vec2 e=vu; if(all(greaterThan(e,vec2(.02)))&&all(lessThan(e,vec2(.98)))&&vl.z<MONZ){ vec2 t=(vec2(mod(vk.z,uCrestN.x),floor(vk.z/uCrestN.x))+vec2(e.x,1.-e.y))/uCrestN; c=mix(c,vec3(.62,.57,.46),texture(tCrest,vec2(t.x,1.-t.y)).r); } ro=.86; tr=.25; }
  } else if(vk.x<.5&&gl>1.05){ // 寄りの具足（yoroi.js）
    float px=max(length(dFdx(vwp)),length(dFdy(vwp))),g=texture(tGrain,vl.xy*6.3+vl.z*4.7).g,b1=texture(tGrain,vl.zy*1.9+vl.x*1.3).b,f1=texture(tGrain,vl.xy*23.+vl.z*19.).r,dust=smoothstep(.10,.95,n.y)*smoothstep(.30,.70,b1*.6+g*.4); vec3 dc=vec3(.20,.165,.115);
    if(gl<1.15){ // 絹の組紐：糸の束が山形に交わる。一本ずつ染めと色あせが違う
      float x=fract(vu.x)-.5,id=floor(vu.x),fd=1.-sat(px/.0017-.15),s=abs(sin(3.14159*(vu.y*2.1+abs(x)*1.7))),r=fract(sin(id*12.9898)*43758.5453); float lu=dot(c,vec3(.3,.6,.1));
      c=mix(c,vec3(lu)*vec3(1.22,1.04,.80)+.004,.14+.22*smoothstep(.45,.75,b1)); c*=(.78+.36*r)*mix(.86,.46+.70*s,fd)*(.88+.24*g); c=mix(c,dc*.8,.20*dust); n=bumpN(n,(s*.00050+f1*.00022)*fd); ro=.80; tr=.10; cls=4.; }
    else if(gl<1.25){ // 籠手：家地の布に鎖を編み付ける。肘の下は格子に透かす
      vec2 q=vu/.0066; float fd=1.-sat(px/.0030-.1),R=0.,H=0.; for(int k=0;k<2;k++){ vec2 p=(fract(q+.5*float(k))-.5)*vec2(1.,1.14); float d=abs(length(p)-.35); R=max(R,smoothstep(.15,.08,d)); H=max(H,sqrt(max(0.,1.-d*d/.0225))); }
      vec2 w=abs(fract(vu/vec2(.034,.038))-.5); float win=smoothstep(.27,.24,max(w.x,w.y))*smoothstep(.27,.33,vu.y+(b1-.5)*.05),m=mix(.58,R,fd)*(1.-win*.96); float wv=sin(vu.x*5200.)*sin(vu.y*5200.);
      vec3 cl=c*(.75+.5*g)*(1.+.12*wv*(1.-sat(px/.0006))); cl=mix(cl,dc*.6,.25*smoothstep(.5,.8,b1)); vec3 fe=mix(vec3(.150,.143,.135),vec3(.10,.056,.034),smoothstep(.52,.74,f1*.5+b1*.5))*(.45+.75*mix(.6,H,fd)); c=mix(cl*mix(.55,1.,win),fe,m); me=.80*m; ro=mix(.90,.40+.2*f1,m); n=bumpN(n,(H*.0012*(1.-win)+g*.0006)*fd); cls=m>.4?0.:4.; }
    else if(gl<1.35){ // 札：一枚ごとの山と、重なりの溝。裾の漆は擦れて下地が出る
      float x=fract(vu.x),y=vu.y,fd=1.-sat(px/.0036-.1),fl=sqrt(max(0.,1.-pow(abs(x*2.-1.),2.6))),gr=smoothstep(.0,.17,min(x,1.-x)); c*=1.15*(.86+.28*g)*mix(.80,mix(.30,1.,gr),fd)*mix(.30,1.,smoothstep(.02,.34,y)); float w=smoothstep(.90,1.,y+.05*f1)*smoothstep(.42,.62,f1*.5+b1*.5); c=mix(c,vec3(.115,.060,.032),w*.75); c=mix(c,dc*.7,.30*dust+.22*(1.-gr)*fd*smoothstep(.4,.7,b1)); ro=.46+.16*g+.2*w; n=bumpN(n,(fl*.0013+f1*.00003)*fd); c=mix(c,dc*.8,.16*smoothstep(.45,.75,b1)); ro+=.10; cls=3.; tr=.55*(1.-w)*(1.-.85*dust)*mix(.35,.75,fd)*(.65+.9*(g-.5))*(1.-.6*smoothstep(.42,.70,b1)); }
    else if(gl<1.45){ // 漆の板：刷毛の大きなうねり、細かな擦り傷、古い断文、埃
      float k=abs(texture(tGrain,vl.xy*.71+vl.z*.53).r+texture(tGrain,vl.zy*1.63+vl.x*.4).g-1.),cr=smoothstep(.020,.004,k)*smoothstep(.50,.66,b1)*(1.-sat(px/.0014)),sc=smoothstep(.70,.78,texture(tGrain,vec2(vl.x*2.1+vl.z*1.7+vl.y*.4,vl.y*37.)).r)*smoothstep(.5,.7,g);
      c*=(.86+.28*b1); c=mix(c,c*.35,cr*.8); c=mix(c,c*1.5+.006,sc*.35); c=mix(c,dc*.75,.34*dust); ro=.44+.14*g+.14*sc; n=bumpN(n,(sin(vl.x*61.+2.3*sin(vl.y*37.))+sin(vl.y*83.+vl.z*41.+1.7*sin(vl.x*29.)))*.00016+(f1*.000012-cr*.00022)*(1.-sat(px/.002))); { float wr=smoothstep(.56,.68,f1*.5+b1*.5); c=mix(c,vec3(.085,.052,.032),.45*wr); c=mix(c,dc*.8,.20*smoothstep(.42,.72,b1)); ro+=.10+.12*wr; cls=3.; tr=.58*clamp(1.-.90*dust-.55*sc-.45*smoothstep(.50,.72,g)-.5*wr,.04,1.); } }
    else { // 金の金具：箔を押した継ぎ目、窪みの古び
      bool au=c.r>c.b*2.; vec2 lf=vec2(vl.x+vl.z*.7,vl.y+vl.z*.2)/.023,fr=fract(lf); float r=fract(sin(dot(floor(lf),vec2(12.9,78.2)))*43758.5),sm=smoothstep(.05,.0,min(min(fr.x,1.-fr.x),min(fr.y,1.-fr.y)))*(1.-sat(px/.0012)),sl=texture(tGrain,vl.xy*.83+vl.z*.6).b,pa=smoothstep(.54,.74,sl*.7+g*.3);
      c=au?mix(vec3(.80,.50,.155),vec3(.84,.57,.20),r)*(.90+.12*r):c*1.6; c=mix(c,c*vec3(.50,.36,.26),pa*.55); c*=1.-.22*sm; c=mix(c,c*vec3(.62,.50,.38),.35*smoothstep(.45,.72,b1)); c=mix(c,dc*.7,.30*dust); me=.84; ro=.40+.08*f1+.24*pa; n=bumpN(n,(sl*.00050+f1*.000012)*(1.-sat(px/.004))+r*.00004); }
  } else if(vk.x<.5&&gl>.64&&gl<.86&&abs(gl-.7)>.002){ // 武将の部品（lords.js）。uv はメートル
    if(gl<.80) c*=.72; float h=texture(tGrain,vl.xy*3.7+vl.z*2.9).b,g=texture(tGrain,vl.xy*13.+vl.z*11.).g;
    if(gl<.685){ float r=texture(tGrain,vl.zy*5.3+vl.x*7.).r; c*=.66+.62*g; c=mix(c,c*vec3(1.55,.86,.55)+vec3(.012,.004,.001),.75*smoothstep(.44,.66,h*.6+r*.4)); n=normalize(n+vec3(g-.5,r-.5,g-r)*.16); ro=.36+.26*h; me=.30; } // 錆地の鉄
    else { vec2 q=vu*620.; float fd=1.-sat(max(fwidth(q.x),fwidth(q.y))*.8);
      if(gl>.80){ float x=vu.x,f=1.-sat(fwidth(x)*1.2),s=texture(tGrain,vec2(x*.37,vl.y*.9)).g,s2=texture(tGrain,vec2(x*1.31,vl.y*1.7+.3)).r; c*=mix(1.,.50+.62*s+.42*s2,f); n=normalize(n+vec3(s2-.5,0.,s-.5)*.42*f); ro=.55+.16*s; me=.85*(1.-smoothstep(.02,.16,c.g)); /* 黒い毛が空を映して灰色に浮かないように */ if(vu.y>1.5) n=normalize(vn); } // 髪と髭
      else { float tw=sin((q.x+q.y)*3.14159)*sin((q.x-q.y)*1.5708); c*=(1.+.16*tw*fd)*(.80+.36*g)*(.88+.24*h); n=normalize(n+vec3(g-.5,h-.5,0.)*.10); ro=.90; tr=.16; cls=4.; { float px=length(dFdx(vwp)),fo=sin(vl.x*31.+vl.y*9.+2.*sin(vl.y*13.+vl.z*7.))+.6*sin(vl.y*41.-vl.x*23.+2.4*sin(vl.x*17.)),cr=texture(tGrain,vl.xy*1.35+vl.z*.9).b+.5*texture(tGrain,vl.xy*2.9+vl.z*2.3).r; n=bumpN(n,fo*.0016+cr*.0011*(1.-sat(px/.006))); c*=.90+.10*cr; }
        if(gl>.75){ // 金の文様：松と花の丸を互い違いに散らす
          vec2 e=vu/.036; e.x+=.5*floor(e.y); vec2 i=floor(e),k=fract(e)-.5; float rn=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5),a=atan(k.y,k.x),r=length(k),m; if(rn<.5) m=smoothstep(.03,-.01,r-.26-.10*cos(a*5.+rn*9.))*smoothstep(.02,.05,abs(r-.15)); else { vec2 w=vec2(abs(k.x),k.y); m=0.; for(int j=0;j<3;j++){ float y=k.y-.20+.19*float(j); m=max(m,smoothstep(.03,-.01,length(vec2(k.x*.62-(j==1?.06:-.04),y*1.5))-.13)*smoothstep(-.10,-.06,y)); } m*=.65+.35*step(.5,fract(k.x*13.)); } float mf=1.-sat(max(fwidth(e.x),fwidth(e.y))*1.4); m=mix(.22,m,mf)*(.70+.5*g); c=mix(c,vec3(.25,.17,.065),m*.38); ro=mix(ro,.50,m); me=m*.25; }
        else if(gl>.725){ vec2 e=vu/.034; e.x+=.5*floor(e.y); vec2 k=fract(e)-.5; float r=length(k),a=atan(k.y,k.x),m=max(smoothstep(.05,-.02,r-.24-.09*cos(a*6.)),smoothstep(.05,.01,abs(abs(k.x)+abs(k.y)-.47))*.8); m=mix(.45,m,1.-sat(max(fwidth(e.x),fwidth(e.y))*1.4)); c=mix(c*.86,c*1.75+vec3(.012),m*.75); ro=mix(.80,.52,m); } } } // 緞子の地紋、布の綾
  } else
  #endif
  if(vk.x>.5){ vec2 q=vu; bool tall=vm.y>5.5; float asp=vm.y>6.5?1.33:tall?1.6:1.37; vec2 e=tall?vec2(q.x,(q.y-(vm.y>6.5?.5:.70))*(vm.y>6.5?1.9:4.33)/1.5*1.04+.5):vec2(q.x,(q.y-.5)*1.45+.5); float m=0.; float k=vk.z; vec2 g=fract(q*1.); if(all(greaterThan(e,vec2(.02)))&&all(lessThan(e,vec2(.98)))){ vec2 t=(vec2(mod(k,uCrestN.x),floor(k/uCrestN.x))+vec2(e.x,1.-e.y))/uCrestN; m=texture(tCrest,vec2(t.x,1.-t.y)).r; }
    c=mix(vfc,vcc,m); if(tall&&vm.y<6.5){ float s=smoothstep(.008,.0,abs(q.y-.10)-.028)+smoothstep(.008,.0,abs(q.y-.21)-.028); c=mix(c,vcc,s); } float w=texture(tGrain,q*vec2(.5,1.2)+vm.x).g; c*=.86+.24*w; float hem=smoothstep(.0,.03,min(min(q.x,1.-q.x),min(q.y,1.-q.y))); c*=.75+.25*hem; ro=.9; tr=.72; }
  else if(vk.y>.08&&vk.y<.125){ float g=texture(tGrain,vec2(vu.x*34.,vu.y*3.2)).g,h=texture(tGrain,vl.zy*2.1+vm.x*5.).b; c*=(.90+.20*(g-.5)*(1.-sat(fwidth(vu.x)*60.)))*(.86+.28*h); ro=.52+.10*g; tr=.10; } else if(vk.y>.14&&vk.y<.16){ ro=.55; tr=.2; } else if(vk.y>1.05){} else if(vk.y>.9){ me=c.r>c.b*2.?.45:.85; ro=.3; if(vk.y<.97){ float g=texture(tGrain,vl.xy*7.+vl.z*5.).g,h=texture(tGrain,vl.xy*2.3+vl.zy*1.9).b; bool au=c.r>c.b*2.; c*=(au?1.05+.45*g:.50+.34*g)*mix(vec3(1),vec3(.70,.58,.46),(au?.4:.6)*smoothstep(.50,.72,h)); me=au?.38:.80; ro=(au?.42:.30)+.26*h; } } /* 金箔：日陰でも金と分かり、日なたで飛ばない */ else if(vk.y>.4){ ro=.34;
  #ifdef HERO
  if(vm.z>.5){ float g=texture(tGrain,vl.xy*6.+vl.z*4.).g,h=texture(tGrain,vl.zy*1.7+vm.x*3.).b; float ag=.35+.65*fract(vm.x*71.7),e1=texture(tGrain,vl.xy*19.+vl.z*15.).r,b2=texture(tGrain,vl.xy*3.3+vl.zy*2.7+vm.x*9.).b;
      float ed=vu.y>.0?smoothstep(.80,.97,vu.y):.0,ch=smoothstep(.60,.70,e1*.45+b2*.40+.30*ed*ag+.05*ag),sc=smoothstep(.68,.76,texture(tGrain,vec2(vl.x*2.3+vl.z*1.9+vm.x*5.,vl.y*31.+vl.x*7.)).r)*smoothstep(.42,.62,h);
      c*=(.80+.30*g)*(.82+.34*h); c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.18,1.05,.88)+.010,.42*ag*smoothstep(.35,.70,b2)); // 日に焼けて艶が引いた漆
      c=mix(c,c*1.6+.012,.45*sc*ag); c=mix(c,mix(vec3(.070,.040,.024),vec3(.115,.100,.085),step(.5,fract(e1*7.))),.85*ch*ag); // 欠けて出た下地と鉄
      float du=smoothstep(.15,.95,n.y)*.55+.45*smoothstep(.46,.74,b2); c=mix(c,vec3(.165,.132,.092),.34*du*ag); ro=mix(.40,.62,ag*du)+.16*g+.14*max(sc,ch); n=bumpN(n,(e1*.00010-ch*.00035+sin(vl.x*47.+3.*sin(vl.y*29.))*.00020)*(1.-sat(length(dFdx(vwp))/.004))); } // 漆塗りの板
  #else
  if(vm.z>.5&&vk.y>.46){ float y=vl.y*24.,x=vl.x*62.; float d=length(vl); float f=fwidth(y); float s=mix(smoothstep(.12,.3,abs(fract(y)-.5)),.75,sat(f*1.6)); c*=.55+.6*s; float lace=smoothstep(.5,.62,abs(fract(x+floor(y)*.5)-.5)*2.)*(1.-s)*(1.-sat(f*1.6))*(1.-sat(fwidth(x)*1.4)); c=mix(c,mix(vec3(.28,.05,.03),vfc*.55,.5),lace*.8); ro=mix(.34,.75,lace); n=normalize(n+vec3(0,(fract(y)-.5)*.35*(1.-sat(f*1.6)),0)); }
  #endif
  }
  float mud=texture(tGrain,vl.xy*.9+vm.x*7.).b; float low=smoothstep(.55,.0,vl.y)*step(vm.y,3.5+3.); c=mix(c,vec3(.12,.085,.05)*(.6+mud),low*.55*smoothstep(.35,.6,mud+low*.25));
  if(uFilm.z>0.){ // 使い込み：泥はね、濡れ、漆の擦れ、布のしわ、一人ずつの色の差
    float r1=fract(vm.x*47.31),r2=fract(vm.x*113.7),K=uFilm.z*(vm.y>6.5&&vm.y<7.5?.5:1.),lu=dot(c,vec3(.25,.65,.10));
    if(vk.x>.5){ vec2 q=vu; float st=texture(tGrain,q*vec2(.7,.45)+r1*3.).b,sk=texture(tGrain,vec2(q.x*2.7+r2,q.y*.22+r1)).g,cr=texture(tGrain,q*vec2(3.1,1.7)+r2).r; c=mix(c,lu*vec3(1.07,1.,.88),.20*uFilm.z); c*=mix(1.,(.74+.56*sk)*(.86+.28*cr),uFilm.z); c=mix(c,vec3(.115,.085,.052),uFilm.z*(.42*smoothstep(.52,.72,st)+.45*smoothstep(.36,.0,q.y+(st-.5)*.5))); n=normalize(n+vec3(cr-.5,sk-.5,cr-sk)*.22*uFilm.z); }
    else { float H=vm.y>3.5&&vm.y<4.5||vm.y>6.5?vl.y*.80:vl.y,a=texture(tGrain,vl.xy*1.3+vl.z*.7+r1*7.).b,b=texture(tGrain,vl.zy*4.7+vl.x*2.1+r2*5.).g,e=texture(tGrain,vl.xy*13.+vl.z*11.+r1).r;
      c=mix(lu*vec3(1.05,1.,.92),c,1.-.26*K); c*=mix(1.,.80+.62*r1,K*.75); c*=mix(vec3(1),mix(vec3(1.12,1.,.84),vec3(.90,.98,1.07),r2),K*.6);
      if(vk.y<.05){ vec2 q=vec2(atan(vl.x,vl.z)*1.9+vl.y*.8,vl.y*1.6+r1*3.); float h0=texture(tGrain,q*.9).r,hx=texture(tGrain,q*.9+vec2(.035,0.)).r,hy=texture(tGrain,q*.9+vec2(0.,.05)).r; n=normalize(n+vec3(h0-hx,(h0-hy)*.8,hx-h0)*2.1*K); c*=mix(1.,.62+.76*h0,K*.8); ro=.93; }
      if(vk.y>.48&&vk.y<.64){ float w=smoothstep(.56,.76,e*.55+b*.50); c=mix(c,vec3(.155,.120,.085),.42*K*w); ro=mix(ro,.50+.34*b,K*.8); }
      if(vk.y>.9&&vk.y<1.05){ ro=mix(ro,.52,K); c*=1.-.25*K*b; }
      if(vk.y>.225&&vk.y<.30) c*=1.-.30*K*smoothstep(.45,.68,a);
      float md=smoothstep(1.05,.12,H+(a-.5)*1.15)*smoothstep(.28,.60,b*.55+a*.40+.42*smoothstep(.55,.0,H)),sp=smoothstep(.66,.76,e*.5+b*.5)*smoothstep(1.75,.5,H); vec3 mc=mix(vec3(.075,.054,.034),vec3(.250,.190,.128),e*.55+r2*.35); float mk=clamp(md*.88+sp*.62,0.,1.)*K; if(vk.y>.225&&vk.y<.42&&vm.y>6.5&&vm.y<7.5&&vl.y>1.40) mk=0.; c=mix(c,mc,mk); ro=mix(ro,mix(.46,.92,b),mk); }
  }
  gbuf(c,n,min(ro,.99)+2.*cls,me,tr,0.); }`;
export function makeTroops({ scene, eng, W, UNITS, ll2xz, heightAt, state, SHARED, N, CROWD_SAMPLES, C }) {
  const T = { VIS: [] }, ids = UNITS.map((u) => u.id), [crest, rows] = crestAtlas(ids.filter((i) => CREST[i])), crestIds = ids.filter((i) => CREST[i]);
  const tex = (d, w, h) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  // 動きの表は行が多く、テクスチャの高さの上限（16,384）を超えるので、4行を横に並べて持つ。並びは元のまま
  const ORI = { rows: Math.ceil(K.rows / 4) }; ORI.data = K.data.length === K.width * 16 * ORI.rows ? K.data : (() => { const d = new Float32Array(K.width * 16 * ORI.rows); d.set(K.data.subarray(0, K.width * 4 * K.rows)); return d; })();
  // 遠くの群衆も、同じ型の中で一人ずつ違う型にする
  const TU = { ...W.TU, ...SHARED, tInst: { value: null }, tClan: { value: null }, tP0: { value: null }, tP1: { value: null }, tQ0: { value: null }, tCrest: { value: crest }, tHada: { value: crest }, uCrestN: { value: new THREE.Vector2(AT, rows) }, uFlag: { value: 1 }, uHeroGun: { value: new THREE.Vector3(-1, -1, -1) }, uLeadAg: { value: new THREE.Vector4(-1, 0, 0, 0) }, tAgM: { value: null }, tAg: { value: null }, tGrid: { value: null }, uGrid: { value: new THREE.Vector4() }, uScale: { value: new Array(10).fill(1) }, uFurI: { value: Array.from({ length: 8 }, () => new THREE.Vector4(-1, 0, 0, 0)) }, uFurK: { value: 14 }, tP2: { value: null }, tQ1: { value: null }, tQ2: { value: null }, tDuel: { value: null }, uAct: { value: 0 }, uActP: { value: 0 }, tClip: { value: tex(ORI.data, K.width * 4, ORI.rows) }, uClipW: { value: K.width / 2 }, uClip: { value: K.info.map((v) => new THREE.Vector4(...v)) }, uRest: { value: REST.map((v) => new THREE.Vector3(...v)) }, uPxW: { value: .001 }, tFight: { value: null }, tLead: { value: null }, tLord: { value: tex(new Float32Array(7 * 128 * 4), 7, 128) }, uKit: { value: 0 } };
  const dotR1=new URLSearchParams(location.search).get('dotTroopVS')==='both';
  const mats = [0, 1, 2, 3].map((LOD) => gMaterial({ vs: TROOP_VS, fs: TROOP_FS, uniforms: TU, defines: { LOD, ...(dotR1&&LOD===1?{DOT_ALIVE:1,DOT_ONE_BONE:1}:{}) }, side: THREE.DoubleSide, cut: '#define CUT\n' }));
  const LODS = [0, 1, 2, 3], GEO = TYPES.map((t) => LODS.map((l) => t === 'kiba' ? kiba(l) : t === 'taisho' ? kiba(l, true) : t === 'bushi' ? footman('yari', l, true) : footman(t, l, false)));
  const opts=new URLSearchParams(location.search);T.regularMode=opts.get('regular')??'fast'; T.protectFaces=opts.get('faceLOD')!=='off'; T.simplifyShadows=opts.get('shadowLOD')!=='off'; T.backgroundBudget=opts.get('bgLOD')==='off'?0:1; // off, mid, compact, rebuild, rebuild-stage, fast
  // fast は元R0/R1のスロットそのものを置き換える。余分なdraw callを増やさない。
  const regFast = T.regularMode === 'fast';
  if (regFast) { const saveR = Math.random; Math.random = rand(94183623); try {
    for (let t = 0; t < TYPES.length; t++) if (t !== 7) { const k = TYPES[t], w = k === 'bushi' ? 'yari' : k; for (const l of [0,1]) { GEO[t][l].dispose(); GEO[t][l] = k === 'kiba' ? kiba(l,false,true) : footman(w,l,t===5,true); } }
  } finally { Math.random = saveR; } }
  T.flag = TU.uFlag; T.tris = GEO.map((g) => g.map((x) => x.attributes.position.count / 3)); T.heroTris = () => HM.map((h) => h && h.m.geometry.index.count / 3);
  const meshes = []; GEO.forEach((ls, t) => ls.forEach((g, l) => { const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); weld(q); const m = new THREE.Mesh(q, mats[l]); m.frustumCulled = false; m.userData.shMax = 2; m.renderOrder = -.8 + l * .01; scene.add(m); meshes.push({ m, t, l, buf: {} }); }));
  // 寄り専用の段：近くにいる者だけを一人ずつ選んで差し替える
  const REGM = [], REGC = [], REG1 = [];
  T.regularLimits = { mid: 110, compact: 300, r1: 240 }; // A/B用の初期目安。画面上の人物の高さ(px)
  const regMid = regFast || T.regularMode === 'mid' || T.regularMode.startsWith('rebuild'), regCompact = T.regularMode === 'compact' || T.regularMode.startsWith('rebuild');
  const addReg = (t, g, l, tag) => { const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); weld(q); const m = new THREE.Mesh(q, mats[l]); m.frustumCulled = false; m.userData.shMax = 2; m.renderOrder = -.8 + l * .01 + .004; m.visible = false; scene.add(m); const i = meshes.length; meshes.push({ m, t, l, buf: {}, regular: tag }); return i; };
  // Three.js のUUID生成が、動画の乱数列を動かさないようにする。生成のみ同期で隔離。
  if (regMid || regCompact) { const savedRandom = Math.random; Math.random = rand(18273649); try {
    for (let t = 0; t < TYPES.length; t++) if (t !== 7) { const k = TYPES[t], w = k === 'bushi' ? 'yari' : k;
    if (regMid) REGM[t] = addReg(t, regularMid(w, t === 5), 1, 'mid');
    if (regCompact) { REGC[t] = addReg(t, t === 4 ? kiba(0, false, true) : footman(w, 0, t === 5, true), 0, 'compact'); REG1[t] = addReg(t, t === 4 ? kiba(1,false,true) : footman(w,1,t===5,true),1,'compactR1'); } } } finally { Math.random = savedRandom; } }
  T.regularTris = () => [REGM, REGC, REG1].map(a => a.map(i => meshes[i]?.m.geometry.index.count / 3));
  const HMid = new Array(10), hPrev = new Map(), extraH = []; let pickBand; T.hMid = true; T.hMidPreset='crowd4k';
  const matH = gMaterial({ vs: TROOP_VS, fs: TROOP_FS, uniforms: TU, defines: { LOD: 0, HERO: 1 }, side: THREE.DoubleSide, cut: '#define CUT\n' }), HM = new Array(10).fill(null), FUR = [], matF = gMaterial({ vs: TROOP_VS, fs: TROOP_FS, uniforms: TU, defines: { LOD: 0, FUR: 1 }, side: THREE.DoubleSide, cut: '#define CUT\n' }); T.heroLodStats=()=>HM.map((h,t)=>h?[h,...HMid[t]??[]].map(x=>({n:x.n,tri:x.m.geometry.index.count/3})):[]); T.hMax = 60; T.furMax = 3;
  const FAL = new Float32Array(NF * 12), tFal = { value: tex(FAL, 3, NF) }, matX = gMaterial({ vs: TROOP_VS, fs: TROOP_FS, uniforms: { ...TU, tFal }, defines: { LOD: 0, HERO: 1, FALLEN: 1 }, side: THREE.DoubleSide, cut: '#define CUT\n' }), FA = {}; T.fallenHero = true; T.fallenPx = 120; T.fallenN = 0; // 倒れた兵の寄りの形
  T.fallenStats = () => Object.entries(FA).flatMap(([t, L]) => L.map((h, i) => ({ t: +t, band: i + 2, n: h.n, tri: h.m.geometry.index.count / 3 }))).filter((x) => x.n);
  // 画面でいちばん大きい数頭だけに重ねる毛並み：0 殻（外側から内側へ描き、隠れる画素を早く捨てる） 1 たてがみと尾の毛束
  const furLate = new URLSearchParams(location.search).get('furLate') !== '0'; // 毛は、近い兵と馬の体の後に描く（隠れる毛の計算を省く）。?furLate=0 で前の描き方
  // 大将の馬印持ち（種類 8・9）の寄りの形。体は旗持ち（6）の頂点をそのまま使い、竿と布の面だけを外す。竿と馬印は群れ用の形から取り、竿は握った手の輪に合わせて細くする
  let BEAR = null; const makeBearer = () => { const own = (g, i) => g.attributes.bn.getX(i) === B.WEP, reg = (g, mat, order) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.shMax = -1; m.renderOrder = order; m.visible = false; scene.add(m); const h = { m, a: new THREE.InstancedBufferAttribute(new Float32Array(32), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }; extraH.push(h); return h; };
    const body = [HM[6], ...HMid[6] ?? []].map((h) => { const g = h.m.geometry, a = g.index.array, o = []; for (let i = 0; i < a.length; i += 3) if (!own(g, a[i])) o.push(a[i], a[i + 1], a[i + 2]); const q = new THREE.InstancedBufferGeometry(); q.setIndex(new THREE.BufferAttribute(new a.constructor(o), 1)); for (const k in g.attributes) if (k !== 'iid') q.setAttribute(k, g.attributes[k]); return reg(q, matH, h.m.renderOrder); });
    const pole = {}; for (const t of [8, 9]) { const g = meshes[t * 4].m.geometry, n = g.attributes.position.count, a = g.index?.array ?? Array.from({ length: n }, (_, i) => i), at = new Map(), o = []; for (let i = 0; i < a.length; i += 3) if (own(g, a[i])) for (let j = 0; j < 3; j++) { const v = a[i + j]; if (!at.has(v)) at.set(v, at.size); o.push(at.get(v)); }
      const q = new THREE.InstancedBufferGeometry(); q.setIndex(o); for (const k in g.attributes) { if (k === 'iid') continue; const f = g.attributes[k], z = f.itemSize, A = new f.array.constructor(at.size * z); for (const [v, i] of at) for (let c = 0; c < z; c++) A[i * z + c] = f.array[v * z + c]; q.setAttribute(k, new THREE.BufferAttribute(A, z, f.normalized)); }
      const P = q.attributes.position; for (let i = 0; i < P.count; i++) if (hyp(P.getX(i), P.getZ(i)) < .0452) P.setXYZ(i, P.getX(i) * .70, P.getY(i), P.getZ(i) * .70); pole[t] = reg(q, mats[0], -.8); }
    BEAR = { body, pole }; };
  const makeFur = () => { for (const g of [furGeo(), hairGeo()]) { const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); weld(q); const m = new THREE.Mesh(q, matF); m.frustumCulled = false; m.visible = false; m.renderOrder = furLate ? -.8 : -1; m.userData.shMax = -1; const side = FUR.length || !furLate ? THREE.DoubleSide : THREE.FrontSide; m.onBeforeRender = () => { matF.side = side; }; /* 殻は面の向きが全部そろっているので表だけ、毛束の板は両面 */ scene.add(m); FUR.push({ m, a: new THREE.InstancedBufferAttribute(new Float32Array(8 * 64), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }); } T.furTris = () => FUR.map((f) => f.m.geometry.index.count / 3); }; T.hero = true;
  T.loadHero = async (note) => { const [{ loadHeads }, { footmanH, kibaH, saihai }] = await Promise.all([import('./heads.js'), import('./hero.js')]), H = await loadHeads(), mid = await import('./heroMid.js'), pack = await mid.loadHeroMids(); pickBand=mid.heroBand; for (const t of [0, 1, 2, 5, 4, 7, 3, 6]) { const n = TYPES[t], g = n === 'kiba' ? kibaH(H) : n === 'taisho' ? kibaH(H, true) : n === 'bushi' ? footmanH('yari', H, true) : footmanH(n, H), q = new THREE.InstancedBufferGeometry(); q.setIndex(g.index); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); const m = new THREE.Mesh(q, matH); m.frustumCulled = false; m.userData.shMax = -1; m.renderOrder = -.9; scene.add(m); HM[t] = { m, a: new THREE.InstancedBufferAttribute(new Float32Array(400), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }; m.visible = false;
      HMid[t] = mid.heroIndices(pack,t,g).map(ix=>{const q1=new THREE.InstancedBufferGeometry(); q1.setIndex(ix);
        for(const k in g.attributes)q1.setAttribute(k,g.attributes[k]);const m1=new THREE.Mesh(q1,matH);
        m1.frustumCulled=false;m1.userData.shMax=-1;m1.renderOrder=m.renderOrder;m1.visible=false;scene.add(m1);
        const h={m:m1,a:new THREE.InstancedBufferAttribute(new Float32Array(400),1).setUsage(THREE.DynamicDrawUsage),n:0};extraH.push(h);return h;});
      if ((t === 0 || t === 1 || t === 5) && HMid[t].length === 5) FA[t] = HMid[t].slice(1).map((s) => { const q1 = new THREE.InstancedBufferGeometry(); q1.setIndex(s.m.geometry.index); for (const k in g.attributes) q1.setAttribute(k, g.attributes[k]); const m1 = new THREE.Mesh(q1, matX); m1.frustumCulled = false; m1.userData.shMax = -1; m1.renderOrder = m.renderOrder; m1.visible = false; scene.add(m1); const h = { m: m1, a: new THREE.InstancedBufferAttribute(new Float32Array(NF), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }; extraH.push(h); return h; });
      await note?.(t); } makeBearer(); makeFur(); await note?.(4);
    TU.tHada.value = await new THREE.TextureLoader().loadAsync('img/hada_map.jpg'); Object.assign(TU.tHada.value, { anisotropy: 4, flipY: false }); KIT = { H, saihai }; for (const id in WHO) { const q = instanced(lordKit(id, H, false, saihai)), m = new THREE.Mesh(q, mats[1]); m.frustumCulled = false; m.userData.shMax = 2; m.visible = false; m.renderOrder = -.8; scene.add(m); LOW[id] = meshes.length; meshes.push({ m, buf: {} }); } TU.uKit.value = 1; await note?.(8); };
  // 大将の頭・羽織・持ち物。中ほどの距離の粗い形は全員分を先に作り、寄りの形は映る人の分だけ作って使い回す
  let KIT = null, tick = 0; const LOW = {}, NEAR = new Map(), KEEP = 5, instanced = (g) => { const q = new THREE.InstancedBufferGeometry(); q.setIndex(g.index); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); return q; };
  T.prepKit = (id) => { if (!KIT || !WHO[id]) return null; let k = NEAR.get(id); if (!k) { if (NEAR.size >= KEEP) { const [o, q] = [...NEAR].reduce((a, b) => b[1].at < a[1].at ? b : a); if (q.at < tick - 1) { scene.remove(q.m); q.m.geometry.dispose(); NEAR.delete(o); } } const m = new THREE.Mesh(instanced(lordKit(id, KIT.H, true, KIT.saihai)), matH); m.frustumCulled = false; m.userData.shMax = -1; m.visible = false; m.renderOrder = -.9; scene.add(m); NEAR.set(id, k = { m, a: new THREE.InstancedBufferAttribute(new Float32Array(32), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }); } k.at = tick; return k; };
  T.wear = (l, who = l.own) => { if (!WHO[who]) who = l.own; if (l.who === who) return; l.who = who; TU.tLord.value.image.data.set(traits(who, l.u.def), l.i * 28); TU.tLord.value.needsUpdate = true; };
  T.kitTris = (id) => { const k = T.prepKit(id); return { near: k.m.geometry.index.count / 3, body: HM[7].m.geometry.index.count / 3, low: meshes[LOW[id]].m.geometry.index.count / 3 }; }; T.lordIds = Object.keys(WHO);
  const OBS = T.obst = makeObst({ W, T });
  const pose = new Pass(`
    #define LOD 2
    uniform vec4 uLeadP[64]; uniform sampler2D tInst,tFight,tDuel,tS0,tS1,tS2,footMap,cohortMap,crowdMap; uniform float cohortAlpha,crowdPhase,crowdTime,uAnim,uTime,uAct,uDt,uFresh,uVmax,uScale[10]; uniform int crowdHead,uCount; uniform sampler2D tGrid,tAgM,tAg; uniform vec4 uGrid,uLeadAg; uniform float uRate; uniform vec3 shotSubject; uniform vec3 uCam; uniform vec3 uEye;
    ${W.DEMGLSL} ${W.RELIEFGLSL} ${FENCEGLSL} ${OBGLSL}
    vec2 rotY(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x+s*v.y,-s*v.x+c*v.y);}
    uniform float uCrowd,uLoose; uniform mat4 uSee; vec2 aSlot; float aRank,aCohort,aFoot,vExit,gRout=0.; vec4 gRun=vec4(0);
    bool seen(vec3 w){ vec4 c=uSee*vec4(w,1.); return c.w>-20.&&max(abs(c.x),abs(c.y))<c.w*1.12+30.; }
    ${POSE_GLSL.replaceAll('${CROWD_SAMPLES}', CROWD_SAMPLES).replaceAll('${CROWD_INTERVAL}', '0.45')}
    float kuse(float c,float h){ if(abs(c-${F1(CL.yThrust)})<.4){ const float A[16]=float[16](${F1(CL.yThrust)},${F1(CL.yThrust_f)},${F1(CL.yThrust_g)},${F1(CL.yUe)},${F1(CL.yShita)},${F1(CL.yKatate)},${F1(CL.yTobi)},${F1(CL.yRen)},${F1(CL.yZR_tM_hiku)},${F1(CL.yZG_tA_oku)},${F1(CL.yZN_tL_tatsu)},${F1(CL.yZT_tL_ageru)},${F1(CL.yZJ_tL_oku)},${F1(CL.yZJ_tM_fuka)},${F1(CL.yZG_tA_tatsu)},${F1(CL.yZG_tA_hiza)}); return A[min(int(h*16.),15)]; } if(abs(c-${F1(CL.yBeat)})<.4){ const float A[24]=float[24](${F1(CL.yBeat)},${F1(CL.yNagi)},${F1(CL.yGyaku)},${F1(CL.ySukui)},${F1(CL.yOshi)},${F1(CL.yZZ_aL_oku)},${F1(CL.yZH_up_oku)},${F1(CL.yZT_aL_fuka)},${F1(CL.yZG_sR_fuka)},${F1(CL.yZJ_aR_hiza)},${F1(CL.yZT_sR_oku)},${F1(CL.yZH_up_hiku)},${F1(CL.yZK_sR_hiku)},${F1(CL.yZR_up_fuka)},${F1(CL.yZZ_aL_hiza)},${F1(CL.yZK_sR_fuka)},${F1(CL.yZK_sL_ageru)},${F1(CL.yZZ_up_hiza)},${F1(CL.yZT_sR_tatsu)},${F1(CL.yZK_sR_yoko)},${F1(CL.yZJ_dn_ageru)},${F1(CL.yZG_sR_yoko)},${F1(CL.yZR_sL_fuka)},${F1(CL.yZH_aR_oku)}); return A[min(int(h*24.),23)]; } if(abs(c-${F1(CL.yGuard)})<.4){ const float A[9]=float[9](${F1(CL.yGuard)},${F1(CL.yJodan)},${F1(CL.yGedan)},${F1(CL.yTate)},${F1(CL.yHiza)},${F1(CL.yKatsugi)},${F1(CL.yHidari)},${F1(CL.yHari)},${F1(CL.yNeru)}); return A[min(int(h*9.),8)]; } if(abs(c-${F1(CL.yFlinch)})<.4){ const float A[20]=float[20](${F1(CL.yFlinch)},${F1(CL.yHitMune)},${F1(CL.yHitKata)},${F1(CL.yHitHara)},${F1(CL.yHitSori)},${F1(CL.yHitKao)},${F1(CL.yHitUde)},${F1(CL.yHitTobi)},${F1(CL.yHitShiri)},${F1(CL.yHitZS_mgi_tue)},${F1(CL.yHitZU_hzL_tue)},${F1(CL.yHitZL_hdr_hir)},${F1(CL.yHitZM_mgi_ote)},${F1(CL.yHitZM_hzR_tue)},${F1(CL.yHitZM_hdr_tue)},${F1(CL.yHitZr_mgi_hir)},${F1(CL.yHitZl_mgi_mta)},${F1(CL.yHitZL_hzL_mta)},${F1(CL.yHitZL_ipp_hra)},${F1(CL.yHitZS_ipp_hir)}); return A[min(int(h*20.),19)]; } if(abs(c-${F1(CL.yWary)})<.4){ const float A[5]=float[5](${F1(CL.yWary)},${F1(CL.yGedan)},${F1(CL.yHari)},${F1(CL.yNeru)},${F1(CL.yHidari)}); return A[min(int(h*5.),4)]; } return c; }
    const float DA[${ND}]=float[${ND}](${DUETS.map((d) => F1(CL[d[0] + 'A'])).join(',')}),DB[${ND}]=float[${ND}](${DUETS.map((d) => F1(CL[d[0] + 'B'])).join(',')}),DD[${ND}]=float[${ND}](${DUETS.map((d) => F1(d[1])).join(',')});
    const vec2 ZE[${ND}]=vec2[${ND}](${DUETS.map((d) => `vec2(${F1(ZE[d[0]][0])},${F1(ZE[d[0]][1])})`).join(',')}); const float ASET[${ND}]=float[${ND}](5.,5.,0.,5.,5.,0.,0.,0.,5.),BSET[${ND}]=float[${ND}](5.,5.,0.,0.,5.,0.,0.,0.,5.);
    ${GAITGLSL}
    ${BODYGLSL}
    const float SETOF[10]=float[10](0.,1.,2.,3.,6.,0.,4.,6.,4.,4.);
    layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy); int id=q.y*${PW}+q.x; o0=vec4(0,-500,0,0); o1=vec4(0); o2=vec4(0); if(id>=uCount) return;
      ivec2 i=ivec2((id*2)%${IW},(id*2)/${IW}); vec4 a=texelFetch(tInst,i,0),b=texelFetch(tInst,i+ivec2(1,0),0),s0=texelFetch(tS0,q,0),s1=texelFetch(tS1,q,0),s2=texelFetch(tS2,q,0); aSlot=a.xy; aRank=a.w; aCohort=b.x; aFoot=b.y; int type=int(b.z)%16; float seed=b.w,idx=floor(fract(b.z)*256.+.5),S=uScale[type],now=uAct;
      vec2 f; float yaw,act,vis=1.,ex=1.; float clip=-1.,ct=0.,set=SETOF[type],near=1.2*S; bool snap=uFresh>.5||s1.x<=0.,hold=false,duel=false,rear=false; vec2 gRear=vec2(0); float lag=fract(seed*23.7);
      int sl=-1; if(aCohort>=0.){ int g=int(aCohort); vec4 am=texelFetch(tAgM,ivec2(g%64,g/64),0); if(am.x>.5) sl=int(am.x+.5)-1+id-int(am.y+.5); } else if(type==7&&abs(-aCohort-1.-uLeadAg.x)<.5&&uLeadAg.y>.5) sl=int(uLeadAg.y+.5)-1;
      if(sl>=0){
        ivec2 b0=ivec2(sl%512,(sl/512)*3); vec4 A0=texelFetch(tAg,b0,0),A1=texelFetch(tAg,b0+ivec2(0,1),0),A2=texelFetch(tAg,b0+ivec2(0,2),0); if(A2.y<=0.) return;
          bool nw=uFresh>.5||s1.x<=0.||!(abs(s0.x)<1e6)||!(abs(s0.w)<1e6); float dt=uDt,k=nw||A2.z>1.2?1.:1.-exp(-dt*(4.+16.*A2.z)); vec2 mv=aCohort<0.?uLeadAg.zw:vec2(0); if(aCohort<0.) k=nw?1.:1.-exp(-dt*7.); vec2 p=nw?A0.xy:mix(s0.xz+mv,A0.xy,k); if(length(p-A0.xy)>12.) p=A0.xy; float y=nw?A0.z:s0.w+wrapA(A0.z-s0.w)*k;
          float sp=abs(A0.w)/S,v=nw?sp:mix(s1.z,sp,1.-exp(-dt*12.)),stride; if(type==4||type==7){ vec2 gt=hgait(v); float ST[5]=float[5](${[STRIDE.hwalk, STRIDE.hwalk, STRIDE.htrot, STRIDE.hcant, STRIDE.hrun].map(F1).join(',')}); int i=int(gt.x); stride=mix(ST[i],ST[i+1],gt.y); } else stride=mix(${F1(STRIDE.walk)},${F1(STRIDE.run)},smoothstep(1.6,2.35,v)); vec2 bdy=bodyK(type,seed); stride*=bdy.x*bdy.y;
          float ph=nw?seed*7.:s1.w; ph=fract(ph+min(v*dt/stride,dt*2.4)*(A0.w<0.?-1.:1.)+1.);
          float c2=A1.x,t2=A1.y,w2; if(!nw&&s2.z>.12&&abs(c2-s2.x)>.4&&A1.w<.5){ c2=s2.x; t2=s2.y+dt; w2=max(0.,s2.z-dt*7.); } else { float br=A1.w<-.1?-A1.w:7.; w2=nw||A1.w>1.5?A1.z:s2.z+clamp(A1.z-s2.z,-dt*br,dt*(A1.w>.5?14.:br)); } /* 負の値はつなぎの速さ */ // 技が変わる時は一度構えに戻してつなぐ
          float ln=nw?0.:mix(fract(s2.w)-.5,A2.w,1.-exp(-dt*7.)),bk=type==4||type==7?(nw?0.:mix(s1.x-2.,clamp(-wrapA(A0.z-s0.w)/max(dt,.001)*v*S*.022,-.22,.22),1.-exp(-dt*4.))):0.; if(type==4||type==7){ vec2 e=vec2(sin(y),cos(y))*1.3*S; ln=nw?0.:mix(fract(s2.w)-.5,clamp(atan(demH(p+e)-demH(p-e),2.6*S)/.9,-.45,.45),1.-exp(-dt*5.)); }
          if(type!=4&&type!=7) bk=clamp((A2.x-floor(A2.x+.5))/.45,0.,1.)*.9; // 徒は、槍をどれだけ立てているか
          float gy=demH(p)+((type==4||type==7)?reliefM(p,y,v,S):relief(p))*.85; /* 馬は、進む向きの前後7点の平均で畦を越える */ if(aCohort<0.&&!nw&&abs(gy-s0.y)<1.5) gy=mix(s0.y+dot(mv,vec2(demH(p+vec2(1,0))-demH(p-vec2(1,0)),demH(p+vec2(0,1))-demH(p-vec2(0,1)))*.5),gy,1.-exp(-dt*9.)); /* 畦を越える時の小さな段をならす */ o0=vec4(p.x,gy,p.y,y); o1=vec4(2.+bk,nw||A1.w>1.5?A2.y:s1.y+clamp(A2.y-s1.y,-dt*2.,dt*2.),v,ph); if((type==4||type==7)&&w2<=0.) t2=0.; o2=vec4(c2,t2,w2,floor(A2.x+.5)+.5+clamp(ln,-.45,.45)); return;
      }
      if(aCohort<0.){ int k=int(-aCohort)-1; vec4 l=uLeadP[k]; f=l.xy+rotY(aSlot,l.z); yaw=l.z; ex=l.w; vis=l.w>.01?1.:0.; if(type>=8&&shotSubject.z>1.92&&shotSubject.z<1.98&&length(f-shotSubject.xy)<5.){ vec2 bk=normalize(shotSubject.xy-uCam.xz); f=shotSubject.xy+bk*9.+vec2(bk.y,-bk.x)*4.6; } } // 寄りの間、馬印の太い竿は武将の斜め後ろへ
      else {
        int g=int(aCohort);
        unitPose(f,yaw,act); if(act<0.){ return; } ex=vExit; vec4 st=texelFetch(tFight,ivec2(g%64,g/64),0),D0=texelFetch(tDuel,ivec2((g%64)*2,g/64),0),D1=texelFetch(tDuel,ivec2((g%64)*2+1,g/64),0);
        if(shotSubject.z>0.){ vec2 s=(uEye.z>.5?uEye.xy:uCam.xz)-shotSubject.xy,of=f-shotSubject.xy; float al=clamp(dot(of,s)/max(dot(s,s),.01),0.,1.); float rr=shotSubject.z+(type==4?1.5:type==6&&shotSubject.z>1.92?1.7:.4)-.5*(1.-al); float od=length(of-al*s); ex*=uEye.z>.5?step(rr+.1,od):smoothstep(rr,rr+.25,od); } // 目の位置を決めてある寄りでは、退く者を先に決めて、溶けかけの姿を見せない
        if(dot(D0.zw,D0.zw)<.2) f+=D0.xy; if(!(st.x>.3&&dot(D0.zw,D0.zw)>.2)) f=obGoal(f,snap?f:s0.xz,yaw,st.w>.5,type,seed,act);
        yaw+=a.z*(uCrowd>.5?mix(1.,.3,smoothstep(0.,.3,act)):act<.05?1.:.3); bool inf=type==0||type==1||type==2||type==5; float P4=3.3+1.6*fract(seed*17.3),slot4=floor((now+seed*40.)/P4),t4=mod(now+seed*40.,P4)/P4*4.,hs=hash12(vec2(slot4,seed*971.));
        if(st.x>.3&&dot(D0.zw,D0.zw)>.2){
          vec2 M=D0.xy,dir=normalize(D0.zw),dc=D1.z<.5?dir:-dir,lat=vec2(dc.y,-dc.x);
          if(inf&&idx<D1.x-.5){ // 一騎ずつの組み合い。両者が同じ乱数と時計を引く
            float ps=fract(D1.y*.618+idx*.37),P=17.+4.*fract(ps*7.3),tt=now+ps*P*3.,n=floor(tt/P),t=tt-n*P,h=hash12(vec2(n+D1.y,idx*3.1)),hp=hash12(vec2(n-1.+D1.y,idx*3.1)),h2=hash12(vec2(n*1.7+D1.y,idx+9.)),h3=hash12(vec2(n+3.,idx*5.+D1.y));
            duel=true; bool A=(h<.5)==(D1.z<.5),lost=(hp<.5)!=(D1.z<.5); int du=D1.w>.5?(h2<.22?7:h2<.40?5:h2<.60?6:h2<.76?3:h2<.86?4:h2<.94?8:1):(h2<.38?8:h2<.62?1:4),dq=int(D1.w+.5);
            float t0=2.6; vec2 c=M+lat*((mod(idx,3.)-1.)*5.4+(h3-.5)*1.6)+dc*((floor(idx/3.)-1.)*5.1+(h2-.5)*1.4); c=obOut(c,3.4); float pre=1.-smoothstep(t0-1.6,t0-.1,t); vec2 ax=rotY(-(h<.5?dc:-dc),(h3-.5)*1.3+pre*(h3-.5)*1.7); f=c+ax*(DD[du]*.5+pre*.7)*S*(A?-1.:1.); yaw=A?atan(ax.x,ax.y):atan(-ax.x,-ax.y); near=1.6*S; vec2 fw=vec2(sin(yaw),cos(yaw));
            set=A?ASET[du]:BSET[du];
            if(t<t0){ clip=set>4.5?${F1(CL.kGuard)}:${F1(CL.yGuard)}; ct=t-t0+4.; if(lost){ if(t<uDt*2.+.03){ s0.xz=M+dir*(9.5+2.*h3)*1.05+lat*((h2-.5)*10.); snap=false; s2.z=0.; s1.z=1.; s1.x=2.; s0.w=atan(-dir.x,-dir.y); } ex*=smoothstep(.0,.5,t); } }
            else if(t<t0+8.){ clip=A?DA[du]:DB[du]; ct=t-t0; if(!A&&du!=5&&ct>4.5) hold=true; if(!A&&du==5) hold=true; }
            else if(A){ if(t-uDt<t0+8.) s0.xz+=fw*ZE[du].x*S; f+=fw*ZE[du].x*S; float u=t-t0-8.; clip=h3<.35&&u<4.?(set>4.5?${F1(CL.kShout)}:${F1(CL.yShout)}):h3>.62&&u<4.&&set<1.?${F1(CL.yPant)}:(set>4.5?${F1(CL.kGuard)}:${F1(CL.yGuard)}); ct=u; }
            else if(du==5){ if(t-uDt<t0+8.){ s0.xz+=fw*ZE[du].y*S; s0.w+=2.93; s2.z=0.; } f=M+dir*17.+lat*((h2-.5)*12.); yaw=atan(dir.x,dir.y); clip=-1.; set=SETOF[type]; ex*=1.-smoothstep(P-2.0,P-1.0,t); }
            else { clip=DB[du]; ct=8.; hold=true; ex*=1.-smoothstep(P-1.1,P-.1,t); }
            if(uCrowd>.5&&!snap){ bool on=abs(s2.x-clip)<.4&&s2.z>.1; float Ld=length(f-s0.xz); if(!on&&(Ld>2.*S||(t>t0+.9&&t<t0+8.))){ duel=hold=false; rear=uFresh<.5; near=1.2*S; clip=Ld>2.*S?-1.:set>4.5?${F1(CL.kGuard)}:${F1(CL.yGuard)}; ct=now; } } // 技の途中からは加わらない
          } else if(type==4){ // 数騎ずつが列の前を駆け抜けては返す。残りは後ろで控える
            if(idx<5.5){ float th=now*.44+idx*1.0472+D1.y*2.+(D1.z<.5?0.:3.1),cs=cos(th),sn=sin(th); f=M+dir*(11.2+sn*(2.0+5.5*smoothstep(.62,.95,abs(cs))))+lat*cs*19.; near=0.; }
            else { rear=true; gRear=vec2(1.,atan(-dir.x,-dir.y)); f+=dir*17.; yaw=atan(-dir.x,-dir.y)+(seed-.5)*.5; near=1.6; if(hs<.10) clip=${F1(CL.hRear)}; ct=t4; }
          } else { // 後ろに控える列：槍衾、鬨、撃ち込み。怯む者、息を切らす者も混じる
            rear=true; gRear=vec2(1.,atan(-dir.x,-dir.y)); f=M+dir*(14.6+(4.5-aSlot.y)*.95+(seed-.5)*(uCrowd>.5?1.9:1.1))+(D1.z<.5?1.:-1.)*lat*(aSlot.x*1.08+(fract(seed*9.7)-.5)*(uCrowd>.5?.9:.5));  yaw=atan(-dir.x,-dir.y)+(seed-.5)*.5; bool front=aSlot.y>1.;
            if(type==0||type==5){ ct=t4; float g=hs+(type==5?-.08:.10*(fract(seed*3.9)-.5)); clip=front?(g<.20?${F1(CL.yThrust)}:g<.34?${F1(CL.yBeat)}:g<.52?${F1(CL.yGuard)}:g<.68?${F1(CL.yWary)}:g<.77?${F1(CL.yFlinch)}:g<.86?${F1(CL.yJostle)}:g<.93?${F1(CL.yShout)}:${F1(CL.yPoint)}):(g<.20?${F1(CL.yGuard)}:g<.38?${F1(CL.yWary)}:g<.50?${F1(CL.yShout)}:g<.62?${F1(CL.yJostle)}:g<.72?${F1(CL.yPant)}:g<.80?${F1(CL.yFlinch)}:g<.88?${F1(CL.yPoint)}:g<.95?${F1(CL.yWipe)}:-1.); clip=kuse(clip,fract(seed*71.3)); }
            else if(type==1){ clip=${F1(CL.teppo)}; ct=mod(now+seed*1.6+floor(aSlot.y*.6)*3.+D1.y,9.); } else if(type==2){ clip=${F1(CL.yumi)}; ct=mod(now+seed*2.2+D1.y,6.); }
          }
        } else if(st.y>.3&&type==1){ clip=${F1(CL.teppo)}; ct=mod(now+seed*1.6+floor(aSlot.y*.6)*3.+aCohort,9.); }
        else if(st.x>.3&&type==2){ clip=${F1(CL.yumi)}; ct=mod(now+seed*2.2,6.); }
        else if(st.z>.3&&(type==0||type==5)){ clip=hs<.42?${F1(CL.yGuard)}:hs<.62?${F1(CL.yWary)}:hs<.74?${F1(CL.yJostle)}:hs<.84?${F1(CL.yPoint)}:${F1(CL.yShout)}; clip=kuse(clip,fract(seed*71.3)); ct=t4; }
        else if((type==0||type==5)&&hs<.16){ clip=hs<.09?${F1(CL.yLean)}:${F1(CL.yMop)}; ct=t4; }
        else if(type==4&&hs>.985){ clip=${F1(CL.hRear)}; ct=t4; }
        if(type==6&&fract(seed*31.7)<.7){ float fl=-texelFetch(cohortMap,ivec2((g%64)*3+2,g/64),0).w; if(fl>0.){ ct=(fl-2.*(1.-cohortAlpha)-24.*fract(seed*7.9))/5.; if(ct>0.){ if(!snap) f=s0.xz; yaw=s0.w; clip=${F1(CL.dNob)}; hold=true; ex*=1.-smoothstep(9.,12.,ct); } } }
      }
      bool run=gRout>0.&&uCrowd>.5&&!snap; if(rear&&gRear.x!=0.) f=obGoal(f,snap?f:s0.xz,gRear.y,false,type,seed,1.); if(run){ vec2 h=gRun.xy,e=f-s0.xz; float al=dot(e,h); clip=-1.; near=1.2*S; duel=hold=false; f=gRun.z>0.?s0.xz+(e-h*al)*min(1.,2.5/max(length(e-h*al),.01))+h*clamp(al,gRun.w/1.6,9.):s0.xz; } bool obs=uOb.w>.5&&!snap&&!duel&&!hold; vec4 ob=obs?obAt(s0.xz):vec4(0); if(obs&&ob.z>=100.){ if(run){ vec2 h=normalize(f-s0.xz+1e-4),w=obVia(ob,s0.xz,s0.xz+h*26.,type==4?2.5:1.)-s0.xz; f=s0.xz+w*min(1.,length(f-s0.xz)/max(length(w),.01)); } else if(type!=4&&(type!=7||aCohort>=0.)) f=obVia(ob,s0.xz,f,1.); else if(length(f-s0.xz)>2.5){ vec2 w=obVia(ob,s0.xz,f,2.5); if(w!=f) yaw=atan(w.x-s0.x,w.y-s0.z); f=w; } }
      bool fnc=uFnA[0].z!=0.&&!snap&&!duel&&!hold; if(fnc) fnPick(s0.xz); if(fnc) f=fnVia(s0.xz,f); /* 竹矢来の向こうへは、切れ目か破れ口から */
      float dt=uDt,lean=fract(s2.w)-.5,bank=s1.x-2.; if(snap){ lean=0.; bank=0.; } vec2 p=snap?f:s0.xz,p00=p,d=f-p; float L=length(d);
      // 新しい群衆：隊列の兵は、実時間で決めた人と馬の限りの中で持ち場を追う。戦い・総崩れ・大将は従来の追い方のまま
      bool nat=uCrowd>.5&&!snap&&!duel&&!hold&&aCohort>=0.&&near>0.&&dt>1e-5,away=false; float rel=1.;
      if(nat){ float D=length(vec3(p.x,s0.y,p.y)-uCam)/uLoose; rel=max(1.,D*D)*(1.+max(0.,L-35.)*.06); // 脚の見えない遠くと、極端に遅れた時だけ限りを緩める
        if(L>1.5&&!seen(vec3(p.x,s0.y+1.,p.y))&&!seen(vec3(f.x,s0.y+1.,f.y))){ p=f; d=vec2(0); L=0.; away=true; } } // 映っていない間に遅れを詰める
      if(L>(nat?200.:90.)){ p=p00=f; d=vec2(0); L=0.; } float y0=snap?yaw:s0.w,v0=snap?0.:s1.z*S,fr=smoothstep(3.,9.,uRate),rush=mix(1.+uRate,1.8+uRate*smoothstep(5.,22.,L),fr); if(nat){ fr=0.; rush=rel; } bool horse=type==4||(type==7&&aCohort<0.); float e0=horse&&!snap&&s2.z<=0.?s2.y:0.,tw=0.,ev=0.; v0-=e0*S; // 馬の s1.z には、その場で向き直る足の分（ev）も入っている。技の無い間は、その分を s2.y に控える
      // ── 周りの体。格子に書いた前の時刻の位置を読み、重なった分だけ退く ──
      vec2 pu=vec2(0); float room=99.,me=float(id),jam=0.; vec2 fwd=vec2(sin(y0),cos(y0)); bool grid=uGrid.z>.5&&dt>1e-5&&!snap&&!hold&&max(abs(p.x-uGrid.x),abs(p.y-uGrid.y))<105.;
      if(grid){ ivec2 gh=ivec2(floor((p-uGrid.xy)/2.4))+160; int R=horse?2:1; for(int gy=-R;gy<=R;gy++)for(int gx=-R;gx<=R;gx++){ ivec2 cc=gh+ivec2(gx,gy); if(cc.x<0||cc.y<0||cc.x>319||cc.y>319)continue; vec4 o=texelFetch(tGrid,cc+ivec2(320,0),0); if(o.w<.5||abs(o.w-1.-me)<.5)continue; vec2 oa=vec2(sin(o.z),cos(o.z));
          if(horse){ for(float s=-.8;s<1.;s+=1.6){ vec2 e=p+fwd*s*S-o.xy; float tt=clamp(dot(e,oa),-1.*S,1.*S); vec2 q2=e-oa*tt; float l=length(q2),R2=1.02*S; if(l<R2) pu+=(l>.03?q2/l:vec2(oa.y,-oa.x)*sign(me-o.w+1.5))*(R2-l)*.5; if(l<.62*S&&o.w-1.<me) jam=1.; } vec2 e=o.xy-p; float ahead=dot(e,fwd),sd=abs(dot(e,vec2(fwd.y,-fwd.x))); if(ahead>0.&&sd<1.15*S&&dot(oa,fwd)>-.3) room=min(room,ahead-2.7*S); }
          else { vec2 e=p-o.xy; float tt=clamp(dot(e,oa),-1.2*S,1.25*S); vec2 q2=e-oa*tt; float l=length(q2),R2=.74*S; if(l<R2) pu+=(l>.03?q2/l:vec2(oa.y,-oa.x))*(R2-l)*(duel?.5:1.); } }
        if(!horse){ ivec2 gp=ivec2(floor((p-uGrid.xy)/.75))+160; for(int gy=-1;gy<=1;gy++)for(int gx=-1;gx<=1;gx++){ ivec2 cc=gp+ivec2(gx,gy); if(cc.x<0||cc.y<0||cc.x>319||cc.y>319)continue; vec4 o=texelFetch(tGrid,cc,0); if(o.w<.5||abs(o.w-1.-me)<.5)continue; vec2 e=p-o.xy; float l=length(e),R2=.56*S; if(l<R2) pu+=(l>.02?e/l:vec2(cos(me),sin(me)))*(R2-l)*.5*(duel?.35:1.); } } }
      if(dt>1e-5&&uCam.y-demH(p)<4.2*S){ vec2 e=p-uCam.xz; float R=horse?4.7:type==3?1.9:1.7,l=length(e); if(l<R) pu+=(l>.01?e/l:vec2(1,0))*(R-l)*(snap?20.:1.); } // カメラの前は避けて通る
      if(!horse&&clip>=0.&&s2.z>.35&&length(pu)<.16*S) pu=vec2(0); // 踏ん張っている者は少し押されても動かない
      { float l=length(pu); if(l>1e-5) pu*=min(l*min(1.,dt*7.),(horse?2.8:1.6)*dt)/l; if(snap) pu=vec2(0); }
      bool planted=false,hback=false; float acc=0.;
      if(horse){ // 馬は前へしか進めない。曲がるには弧を描き、止まるにも距離が要る
        float at=L>1e-4?atan(d.x,d.y):yaw,go=.2*(1.-smoothstep(.1,.5,v0)),kl=smoothstep(.7+go,1.6+go,L),want=min(max(0.,mix(max(0.,dot(d,fwd)),L,kl)-.4)*1.25,nat?9.6*S*(.9+.1*seed)*rel:mix(uVmax*1.55*(1.+max(0.,L-25.)*.05),8.5+max(0.,L-8.)*1.8,fr))*mix(1.,smoothstep(2.,10.,L),fr),dy=mix(wrapA(yaw-y0),wrapA(at-y0),kl); want*=mix(1.,.30,smoothstep(.45,1.5,abs(dy))); want=min(want,max(0.,room*1.6)+.0); float bv=L<3.*S&&abs(wrapA(at-y0))>1.9?clamp((L-.6)*2.5,0.,.55):0.; bool back=bv>0.; if(back){ want=0.; dy=wrapA(yaw-y0); } /* 近い時は体の前にある分だけ進み、後ろの分だけ退く。退く速さは着く所で0になるので、進むと退くを往復しない */
        float v1=snap?0.:v0+clamp(want-v0,-8.5*rush*dt,5.2*rush*dt); if(back) v1=max(0.,min(v1,v0-bv)); hback=back&&v1<bv; float wm=min(1.7,6.5/max(v1,2.))*mix(.55,1.,smoothstep(.0,1.5,v1))*rush,turn=clamp(dy*2.6,-wm,wm); y0+=turn*dt; fwd=vec2(sin(y0),cos(y0)); p+=fwd*v1*dt+(back?d/L*bv*dt:vec2(0)); tw=abs(turn)*.75; /* 向き直る間の蹄の速さ */ acc=dt>1e-5?(v1-v0)/dt:0.;
        vec2 e=fwd*1.3*S; float sl=atan(demH(p+e)-demH(p-e),2.6*S); float k=1.-exp(-dt*5.); lean=mix(lean,clamp((sl+clamp(acc*.006,-.05,.05))/.9,-.45,.45),snap?1.:k); bank=mix(bank,clamp(-turn*v1*.022,-.22,.22),k);
      } else if(nat){ // 徒：歩き出しと止まり際に遊びを持たせ、速い時は体の向いた方へ進む
        planted=clip>=0.&&s2.z>.35&&L<(rear?1.+1.4*lag:1.5)*S; vec2 u=L>1e-4?d/L:fwd; float al=dot(fwd,u),want=planted||L<(v0<(rear?.06:.15)*S?(rear?fract(now/1.8+seed*13.)<.14?.5+1.3*lag:1e4:.45):.10)*S?0.:min(L*1.6,4.1*S*(.86+.14*seed)*rel);
        if(want>1.2*S) want=max(1.2*S,want*mix(.3,1.,smoothstep(-.3,.75,al))); if(clip>=0.&&s2.z>.05&&L>.1) want=0.;
        float va=y0+(s1.x<1.99?(2.-s1.x-.02)/.9*6.2832-PI:0.); vec2 vv=v0*vec2(sin(va),cos(va)),dv=u*want-vv; float dl=length(dv); vv+=dv*min(1.,(want<v0?max(6.*S*rel,1.9*v0):4.*S*rel)*dt/max(dl,1e-4)); float v1=length(vv); p+=vv*dt; acc=(v1-v0)/dt; lean=mix(lean,clamp(acc*.030,-.22,.26),1.-exp(-dt*7.));
        float ty=v1>.9*S?atan(vv.x,vv.y):L>1.3*S?atan(d.x,d.y):yaw; y0+=clamp(wrapA(ty-y0)*5.,-3.6,3.6)*min(dt,.2); bank=v1>.02?-.02-(wrapA(atan(vv.x,vv.y)-y0)+PI)/6.2832*.9:0.;
      } else {
        // 撃つ・構える間は足を止める。大きくずれたときだけ構えを解いて歩き直す
        planted=clip>=0.&&s2.z>.35&&!snap&&L<(duel?.55:1.5)*S; float want=hold||planted?0.:min(L*(uCrowd>.5?3.:4.5),uCrowd>.5?3.9*S:mix(uVmax*(1.+max(0.,L-16.)*.10),5.2+max(0.,L-5.)*2.2,fr)); want=mix(want,mix(min(want,L*.35),want,smoothstep(4.,11.,L)),fr); if(!duel&&clip>=0.&&s2.z>.05&&L>.1) want=0.; // 構えが解けるまで動き出さない
        float v1=snap?0.:clamp(want,v0-14.*rush*dt,v0+7.*rush*dt); float mv=min(L,v1*dt); if(L>1e-4) p+=d/L*mv; acc=dt>1e-5?(v1-v0)/dt:0.; lean=mix(lean,clamp(acc*.030,-.22,.26),snap?1.:1.-exp(-dt*7.)); bank=0.; float dm=L>1e-4&&mv>1e-5?atan(d.x,d.y):1e3;
        float ty=yaw; if(v0>mix(.5,2.4,fr)*S&&L>.3) ty=atan(d.x,d.y); y0+=clamp(wrapA(ty-y0),-dt*6.*rush,dt*6.*rush); if(clip>=0.&&(planted||hold)&&duel) y0=y0+clamp(wrapA(yaw-y0),-dt*9.,dt*9.); if(dm<99.) bank=-.02-(wrapA(dm-y0)+PI)/6.2832*.9;
      }
      if(horse&&grid) ex=min(ex,s1.y<.02&&jam>.5?0.:clamp(s1.y+(jam>.5?-1.6:.8)*dt,0.,1.)); // どうしても重なる馬は、片方が退く
      p+=pu; vec2 pq=p; if(dt>1e-5){ if(fnc) p=fnBlock(p00,p,horse?2.:.62); if(obs&&(ob.z<50.||ob.z>=100.)) p=obBlock(ob,p00,p,horse?2.2:.62); } float v=dt>1e-5?length(p-p00)/dt/S:s1.z; if(away) v=min(v,horse?9.6:4.1); if(horse&&p!=pq) v=min(v,(hback?length(pq-p00):max(0.,dot(p-p00,fwd)))/dt/S); /* 壁に押し戻された分は、歩いた速さに入れない */ float sp=snap?0.:mix(s1.z-e0,v,1.-exp(-dt*14.)); if(horse&&!snap) ev=mix(e0,max(0.,tw-sp),1.-exp(-dt*7.)); if(planted&&length(pu)<.002) sp=min(sp,v+.0);
      float stride; if(set>5.5&&horse){ vec2 g=hgait(sp+ev); float ST[5]=float[5](${[STRIDE.hwalk, STRIDE.hwalk, STRIDE.htrot, STRIDE.hcant, STRIDE.hrun].map(F1).join(',')}); int i=int(g.x); stride=mix(ST[i],ST[i+1],g.y); } else stride=mix(${F1(STRIDE.walk)},${F1(STRIDE.run)},smoothstep(1.6,2.35,sp)); vec2 bdy=bodyK(type,seed); stride*=bdy.x*bdy.y; float ph=snap?seed*7.:s1.w; ph=nat?fract(ph+min(v*dt/stride,dt*3.)*(dot(p-p00,vec2(sin(y0),cos(y0)))<0.?-1.:1.)+ev*dt/stride*(hback?-1.:1.)+1.):fract(ph+min(sp*dt/stride,dt*mix(2.4,1.5,fr))*(hback?-1.:1.)+ev*dt/stride*(hback?-1.:1.)+1.); // 進んだ分だけ脚を進める
      float ready=duel?near:.30*S; if(horse) ready=near; float wt=clip>=0.&&(hold||planted||L<ready)?1.:0.; if(horse&&sp>.35) wt=0.; if(!duel&&!horse&&!planted&&sp>.6) wt=0.; float ws=duel?6.:3.2,w=snap?wt:clamp(s2.z+clamp(wt-s2.z,-dt*ws,dt*ws),0.,1.);
      if(clip<0.){ clip=s2.x; ct=s2.y; } if(horse){ if(w<=0.) ct=ev; else ev=0.; }
      o0=vec4(p.x,demH(p)+((type==4||type==7)?reliefM(p,y0,sp,S):relief(p))*.85,p.y,y0); o1=vec4(vis>0.?2.+bank:0.,ex,sp+ev,ph); o2=vec4(clip,ct,w,floor(set+.5)+.5+clamp(lean,-.45,.45)); }`, { ...TU, ...OBS.U, uCount: { value: 0 }, tS0: { value: null }, tS1: { value: null }, tS2: { value: null }, uCrowd: { value: 1 }, uLeadP: { value: new Float32Array(256) }, uLoose: { value: 420 }, uSee: { value: new THREE.Matrix4() }, uRate: { value: 0 }, uDt: { value: 0 }, uFresh: { value: 1 }, uVmax: { value: 8 }, uEye: { value: new THREE.Vector3() }, uFnA: { value: new Float32Array(32) }, uFnI: { value: new Int32Array(4) } }, { mrt: true }); T.eye = pose.u.uEye.value;
  // 近くの兵の位置を格子へ書く。左半分は徒歩（0.75m）、右半分は馬（2.4m）
  const gridRT = new THREE.WebGLRenderTarget(640, 320, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }), gridGeo = new THREE.BufferGeometry(), gridScene = new THREE.Scene(), gridCam = new THREE.OrthographicCamera();
  const gridMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tInst: TU.tInst, tS0: { value: null }, tS1: { value: null }, tS2: { value: null }, uGrid: TU.uGrid }, vertexShader: `in float gid; uniform highp sampler2D tInst,tS0,tS1,tS2; uniform vec4 uGrid; flat out vec4 o1; const float DBL[${ND}]=float[${ND}](${DUETS.map((d) => F1(CL[d[0] + 'B'])).join(',')});
    void main(){ gl_Position=vec4(9,9,9,1); gl_PointSize=1.; o1=vec4(0); int id=int(gid); ivec2 q=ivec2(id%${PW},id/${PW}); vec4 a=texelFetch(tS0,q,0),b=texelFetch(tS1,q,0); if(b.x<=0.||b.y<.3)return; vec4 c=texelFetch(tS2,q,0),ii=texelFetch(tInst,ivec2((id*2)%${IW}+1,(id*2)/${IW}),0); int t=int(ii.z)%16; bool h=t==4||t==7; if(!h&&c.z>.5&&c.y>5.) for(int i=0;i<${ND};i++) if(abs(c.x-DBL[i])<.4) return; if(!h&&c.z>.5&&abs(c.x-${F1(CL.dShot)})<.4&&c.y>1.5) return; float cs=h?2.4:.75; vec2 g=floor((a.xz-uGrid.xy)/cs)+160.; if(any(lessThan(g,vec2(0)))||any(greaterThan(g,vec2(319))))return; o1=vec4(a.xz,a.w,float(id)+1.); if(h)g.x+=320.; gl_Position=vec4((g+.5)/vec2(320.,160.)-1.,0.,1.); }`, fragmentShader: 'flat in vec4 o1; out vec4 o; void main(){ o=o1; }' }); const gridPts = new THREE.Points(gridGeo, gridMat); gridPts.frustumCulled = false; gridScene.add(gridPts);
  const drawGrid = (r, p) => { const e = U.uCam.value, on = e.y - heightAt(e.x, e.z) < 90; TU.uGrid.value.set(Math.round(e.x / 2.4) * 2.4, Math.round(e.z / 2.4) * 2.4, on ? 1 : 0, 0); if (!on) return; const u = gridMat.uniforms; u.tS0.value = p.textures[0]; u.tS1.value = p.textures[1]; u.tS2.value = p.textures[2]; const o = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(gridRT); r.setClearColor(0, 0); r.clear(); r.autoClear = false; r.render(gridScene, gridCam); r.autoClear = ac; r.setRenderTarget(o); TU.tGrid.value = gridRT.texture; };
  let P2 = [], hi = 0, duel, pairOf = new Map(), lead, fight, clan, cohorts = [], count = 0, corpses = null, corpseCells = new Map(), corpseN = 0, curtain = null;
  const mkPose = (h) => { const r = new THREE.WebGLRenderTarget(PW, h, { count: 3, depthBuffer: false }); r.textures.forEach((t) => { t.type = THREE.FloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; }); return r; };
  // 倒れた兵
  // 5通りの倒れ方 × 3段の細かさ。盆地じゅうに数千体あるので、見える所だけを距離に応じた細かさで描く
  const fallen = [['d0B', 8], ['d2B', 8], ['d1B', 8], ['d6B', 8], ['d4B', 8]].map(([c, t], q) => [1, 2, 3].map((lod) => { const src = footman(q === 1 ? 'teppo' : 'none', lod, q === 2), o = skin(src, K, c, t), A = src.attributes.a0, keep = []; for (let i = 0; i < A.count; i += 3) if (A.getY(i) < .5 && A.getZ(i) !== 5 && o.attributes.position.getY(i) > -5) keep.push(i, i + 1, i + 2); const g = new THREE.BufferGeometry(), pick = (at, n) => { const a = new Float32Array(keep.length * n); keep.forEach((i, k) => { for (let c = 0; c < n; c++) a[k * n + c] = at.array[i * n + c]; }); return new THREE.BufferAttribute(a, n); }; g.setAttribute('position', pick(o.attributes.position, 3)); g.setAttribute('normal', pick(o.attributes.normal, 3)); g.setAttribute('color', pick(o.attributes.color, 3)); keep.forEach((i, k) => { if (A.getZ(i) === 6) g.attributes.color.setXYZ(k, .55, .52, .45); }); g.setAttribute('armor', new THREE.BufferAttribute(new Float32Array(keep.map((i) => A.getX(i))), 1)); g.translate(0, .02, 0); return g; }));
  const FCLIP = ['d0B', 'd2B', 'd1B', 'd6B', 'd4B'].map((k) => CL[k]), fallMat = gMaterial({ side: THREE.DoubleSide, cut: '#define CUT\n', vs: `in vec3 color; in float armor; out vec3 sc,sn; flat out float fx;
  void main(){ mat4 m=mat4(1.); fx=0.; sc=color;
    #ifdef USE_INSTANCING
    m=instanceMatrix; fx=m[0][3]; m[0][3]=0.; // 使わない升に、寄りの形へ替わった割合を入れてある
    #endif
    #ifdef USE_INSTANCING_COLOR
    sc*=mix(vec3(1.),instanceColor,armor);
    #endif
    m=modelMatrix*m; vec3 w=(m*vec4(position,1.)).xyz; sn=normalize(mat3(m)*normal); emit(w,w); }`, fs: `in vec3 sc,sn; flat in float fx; uniform float uFrame; void main(){ if(fx<0.&&ign(gl_FragCoord.xy,uFrame)<-fx) discard; vec3 n=normalize(sn); if(!gl_FrontFacing)n=-n; gbuf(sc,n,.85,0.,0.,0.); }` });
  const d3 = new THREE.Object3D(), cc = new THREE.Color(), CELL = 100;
  T.corpsesNear = (x, z, R, f) => { for (let i = Math.floor((x - R) / CELL); i <= Math.floor((x + R) / CELL); i++) for (let j = Math.floor((z - R) / CELL); j <= Math.floor((z + R) / CELL); j++) for (const q of corpseCells.get(i * 4096 + j)?.L ?? []) f(q); };
  T.resetCorpses = () => { corpses ??= fallen.map((ls) => ls.map((g) => { const m = new THREE.InstancedMesh(g, fallMat, 1); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); m.count = 0; m.visible = false; m.frustumCulled = false; m.userData.shMax = 1; m.userData.buf = {}; scene.add(m); return m; })); corpseCells = new Map(); corpseN = 0; };
  T.addCorpse = (x, z, yaw, color) => { { const w = T.obst?.clear(x, z, 1.9); if (w) [x, z] = w; } const k = corpseN++ % fallen.length, e = 1.2, h = (a, b) => heightAt(x + a, z + b), y = h(0, 0), id = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); d3.position.set(x, y, z); d3.rotation.set(Math.atan2(h(0, e) - h(0, -e), 2 * e) * -1, yaw * 7.3, 0, 'XYZ'); d3.scale.setScalar(state.scale); d3.updateMatrix(); cc.copy(color).multiplyScalar(.8); let c = corpseCells.get(id); if (!c) corpseCells.set(id, c = { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, y0: y, y1: y, L: [] }); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y); c.L.push({ k, x, y, z, m: Float32Array.from(d3.matrix.elements), c: [cc.r, cc.g, cc.b], rx: d3.rotation.x, ry: d3.rotation.y % (Math.PI * 2) }); }; // 向きは大きな数なので、一周の中へ畳んでから GPU へ渡す
  // 画に大きく映る順に、寄りの兵と同じ形（hero-mid の 16,044〜約2,500 三角形）で描く。人数は T.hMax の4割まで。立っている兵で枠が埋まっていても、その3分の1は残す
  const fCand = []; let fTick = 0;
  const pickFallen = (cam, room, alive) => { fTick++; T.fallenN = 0; if (!corpses || !T.hero || !T.hMid || !T.fallenHero || !FA[0] || !pickBand) return Infinity;
    const H = U.uRes.value.y, K = H * cam.projectionMatrix.elements[5] * 1.75 * state.scale / 2, R = K * Math.min(1, 1080 / Math.max(1, H)) / T.fallenPx, e = cam.position, L = fCand; L.length = 0;
    for (const c of corpseCells.values()) { if (hyp(c.x - e.x, c.z - e.z) - CELL * .72 > R) continue; for (const q of c.L) { const d = hyp(q.x - e.x, q.y + .3 - e.y, q.z - e.z); if (d > R || (T.bare && hyp(q.x - T.bare.x, q.z - T.bare.z) < T.bare.r)) continue; sp.center.set(q.x, q.y + .3, q.z); sp.radius = 1.7 * state.scale; if (fr.intersectsSphere(sp)) L.push([q.ft === fTick - 1 ? d / 1.06 : d, d, q]); } }
    L.sort((a, b) => a[0] - b[0]); const cap = Math.min(NF, Math.max(2, Math.round(T.hMax * .4))), n = Math.min(L.length, cap, Math.max(Math.ceil(cap / 3), room)), lim = Math.min(R, L[n]?.[0] ?? R);
    for (let i = 0; i < n; i++) { const [s, d, q] = L[i], w = fade(s, lim); if (!w) continue; const t = q.k === 1 ? 1 : q.k === 2 ? 5 : 0, b = Math.max(2, pickBand(K / Math.max(.1, d), q.fb ?? -1, 'crowd4k', false, H, i + 1, alive + n)), h = FA[t]?.[b - 2]; if (!h) continue;
      q.s ??= Math.abs(Math.sin(q.x * 12.9898 + q.z * 78.233) * 43758.5453) % 1; FAL.set([q.x, q.y, q.z, q.ry, FCLIP[q.k], q.rx, state.scale, t, q.c[0], q.c[1], q.c[2], q.s], T.fallenN * 12); h.a.array[h.n++] = T.fallenN++ + (w < 16 ? w / 32 : 0); q.ft = fTick; q.fw = w; q.fb = b; } if (T.fallenN) tFal.value.needsUpdate = true;
    return n ? L[0][1] : Infinity; };
  function lodCorpses(view, sh, e, A) { // 視錐は呼び元で決めてある
    if (!corpses || sh > 1) return; for (const ls of corpses) for (const m of ls) { const b = m.userData.buf[view] ??= { m: null, c: null, n: 0, q: [], f: [] }; b.n = 0; b.lo = 1e9; b.hi = 0; }
    for (const c of corpseCells.values()) { sp.center.set(c.x, (c.y0 + c.y1) / 2, c.z); sp.radius = CELL * .72 + (c.y1 - c.y0) / 2 + 3; if (!fr.intersectsSphere(sp) || (sh >= 0 && CULL.sh && !CULL.casts(sp.center.x, sp.center.y, sp.center.z, sp.radius, c.y1 + 3, CULL.m))) continue; const far = hyp(c.x - e.x, c.z - e.z) - CELL * .72;
      for (const q of c.L) { if (T.bare && hyp(q.x - T.bare.x, q.z - T.bare.z) < T.bare.r) continue; const fw = sh < 0 && q.ft === fTick ? q.fw : 0; if (fw === 16) continue; let l = far > A[2] ? 2 : far > A[1] ? 1 : 0; if (l < 2) { const d = hyp(q.x - e.x, q.y - e.y, q.z - e.z); l = d > A[2] ? 2 : d > A[1] ? 1 : 0; } if (sh === 1) l = Math.max(1, l); const b = corpses[q.k][l].userData.buf[view], i = b.n++; if (!b.m || i >= b.m.count) { const N = Math.max(64, (b.m?.count ?? 0) * 2), nm = new Float32Array(N * 16), nc = new Float32Array(N * 3); if (b.m) { nm.set(b.m.array); nc.set(b.c.array); } b.m = new THREE.InstancedBufferAttribute(nm, 16).setUsage(THREE.DynamicDrawUsage); b.c = new THREE.InstancedBufferAttribute(nc, 3).setUsage(THREE.DynamicDrawUsage); } if (b.q[i] !== q || b.f[i] !== fw) { b.q[i] = q; b.f[i] = fw; b.m.array.set(q.m, i * 16); if (fw) b.m.array[i * 16 + 3] = -fw / 16 - .001; b.c.array.set(q.c, i * 3); if (i < b.lo) b.lo = i; if (i >= b.hi) b.hi = i + 1; } } }
    for (const ls of corpses) for (const m of ls) { const b = m.userData.buf[view]; m.visible = b.n > 0; m.count = b.n; if (!b.n) continue; m.instanceMatrix = b.m; m.instanceColor = b.c; if (b.hi > b.lo) { sendPart(b.m, b.lo, b.hi, 16); sendPart(b.c, b.lo, b.hi, 3); } } }
  T.build = (SIM, Footsteps) => {
    const S = state.scale, L = [], VIS = [], jm = [], fires = []; OBS.camps = []; OBS.of = {}; OBS.stamp++; cohorts = SIM.cohorts.map((g) => ({ g, parts: [] })); let total = 0, ln = 0; clan = new Float32Array(SIM.units.length * 3 * 4); fight = new Float32Array(64 * Math.ceil(SIM.cohorts.length / 64) * 4); duel = new Float32Array(128 * Math.ceil(SIM.cohorts.length / 64) * 8); pairOf = new Map(); lead = new Float32Array(128 * 2 * 4); T.leads = [];
    SIM.units.forEach((unit, ui) => { const u = unit.def, rnd = rand(unit.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), cx = unit.def0x(), cz = unit.def0z(), b = THREE.MathUtils.degToRad(u.face), fx = Math.sin(b), fz = -Math.cos(b), rx = Math.cos(b), rz = Math.sin(b), base = unit.originalCohorts;
      const ac = C(u.armor || '#3a302a'), fc = C(u.color), key = CREST[u.id] ? u.id : u.parent && CREST[u.parent] ? u.parent : 'ishida', cr = CREST[key], k2 = C(cr[1]); clan.set([ac.r, ac.g, ac.b, u.armor ? 1 : 0, fc.r, fc.g, fc.b, 1, k2.r, k2.g, k2.b, crestIds.indexOf(key)], ui * 12);
      const guards = base.filter((g) => g.formation && g.band === 'honjin'), guard = guards.reduce((p, g) => !p || hyp(g.lx, g.lz) < hyp(p.lx, p.lz) ? g : p, null), depth = Math.max(...base.map((g) => Math.abs(g.lz))), hq = [unit.fixedHQ ? 0 : guard?.lx ?? 0, unit.fixedHQ ? 0 : guard?.lz ?? -depth, 10, 9];
      const push = (co, type, x, z, a, rank, foot) => { const ps = cohorts[co].parts; let q = ps[ps.length - 1]; if (!q || q.t !== type) ps.push(q = { t: type, s: L.length / 8, n: 0 }); q.n++; L.push(x, z, a, rank, co, foot, ui * 16 + type + Math.min(255, Math.floor(rank * cohorts[co].g.cap)) / 256, rnd()); };
      for (const g of base) { const n = g.cap, files = Math.ceil(Math.sqrt(n * 1.5)), A = [], B = []; for (let i = 0; i < n; i++) { const row = Math.floor(i / files), inR = Math.min(files, n - row * files), x = (i % files - (inR - 1) / 2 + (rnd() - .5) * .28) * 1.35, z = ((Math.ceil(n / files) - 1) / 2 - row + (rnd() - .5) * .24) * 1.8, seat = g.formation ? Footsteps.seat(g, i) : { x, z }, t = TYPES.indexOf(g.role), e = [seat.x, seat.z, (rnd() - .5) * .32, (i + .5) / n, g.firstFoot === undefined ? -1 : g.firstFoot + i]; (t < 4 && i % 11 === 0 ? B : A).push([t < 4 && i % 11 === 0 ? 5 : t, ...e]); }
        for (const e of [...A, ...B]) push(g.id, ...(e[0] === 4 ? [4, e[1] * 1.45, e[2] * 2.3, ...e.slice(3)] : e)); if (!g.formation || g === g.company.groups.find((q) => q.band === 'honjin')) push(g.id, 6, 0, 0, 0, .001, g.firstFoot ?? -1); }
      if (!u.hidden) total += unit.group ? unit.n0 : u.n; let anchorL = [0, 0];
      if (!u.hidden && (!u.alternateFormation || unit.command)) { const [hu, hv, hw, hd] = hq, W2 = (lx, lz) => { const x = cx - rx * lx + fx * lz, z = cz - rz * lx + fz * lz; return [x, heightAt(x, z), z]; }, cs = [[hu - hw, hv + hd], [hu + hw, hv + hd], [hu + hw, hv - hd], [hu - hw, hv - hd], [hu - hw, hv + hd]]; for (let e = 0; e < 4; e++) { const [a0, b0] = cs[e], [a1, b1] = cs[e + 1], sg = Math.max(1, Math.ceil(hyp(a1 - a0, b1 - b0) / 1.6)); for (let s = 0; s < sg; s++) { if (e === 0 && Math.abs((s + .5) / sg - .5) < .14) continue; const p = (q) => { const t = q / sg, sag = Math.sin(q * 2.1) * .12; return W2(a0 + (a1 - a0) * t + (e % 2 ? sag : 0), b0 + (b1 - b0) * t + (e % 2 ? 0 : sag)); }; jm.push([p(s), p(s + 1), fc]); } } { const o = W2(hu, hv); OBS.camps.push([o[0], o[2], fx, fz]); OBS.of[unit.id] = [o[0], o[2]]; } for (const k of [-.5, .5]) { const f = W2(hu + hw * k, hv + hd + 1.5); fires.push([f[0], f[1] + 1.15, f[2]]); }
        anchorL = [hu, hv]; const q = { u: unit, l: anchorL, i: ln++ }; T.leads.push(q); q.own = whoOf(u.id); T.wear(q); q.s = L.length / 8; q.t = 7; q.b = u.leaderMark === 'fan' ? 9 : 8; L.push(0, 0, 0, 0, -(q.i + 1), -1, ui * 16 + 7, ((LORDS[u.id] ?? LORDS[u.id.split('_')[0]] ?? 11) + .5) / 16); L.push(-2.4, -2.2, 0, 0, -(q.i + 1), -1, ui * 16 + q.b, rnd()); }
      VIS.push({ id: u.id, unitId: unit.id, label: !unit.group || unit.command, def: u, mats: { uni: { uRout: { value: new THREE.Vector3() }, uExtent: { value: new THREE.Vector2() }, uVis: { value: 1 }, uLook: { value: new THREE.Vector3() }, uMarch: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } } }, armorCol: ac, vis: u.hidden ? 0 : 1, anchorL }); });
    count = L.length / 8; const h = Math.ceil(count * 2 / IW), D = new Float32Array(IW * h * 4); D.set(L); for (const k of ['tInst', 'tClan', 'tFight', 'tLead', 'tDuel']) TU[k].value?.dispose(); TU.tInst.value = tex(D, IW, h); TU.tClan.value = tex(clan, 3, SIM.units.length); TU.tFight.value = tex(fight, 64, fight.length / 256); TU.tDuel.value = tex(duel, 128, duel.length / 512); TU.tLead.value = tex(lead, 128, 2);
    pose.u.uLeadP.value = lead.subarray(0, 256); T.agents?.reset(); P2.forEach((p) => p.dispose()); P2 = [mkPose(Math.ceil(count / PW)), mkPose(Math.ceil(count / PW))]; T.fresh = 3; pose.u.uCount.value = count; gridGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); gridGeo.setAttribute('gid', new THREE.BufferAttribute(new Float32Array(count).map((_, i) => i), 1)); TU.uScale.value = TYPES.map((_, i) => i === 6 ? 1 + (S - 1) * .75 : i > 6 ? Math.max(1.3, S * (i === 7 ? 1.05 : 1)) : S);
    // 陣幕：白地に隊の色の帯。上下を細かく割り、風で膨らませる
    T.curtains = jm.map(([a, e]) => [a[0], a[2], e[0], e[2]]); if (curtain) { scene.remove(curtain); curtain.geometry.dispose(); } const PP = [], CC = [], hY = 2.7; for (const [a, e, f] of jm) for (let i = 0; i < 6; i++) { const y0 = .12 + i / 6 * hY, y1 = .12 + (i + 1) / 6 * hY, c = i === 2 || i === 3 ? f : { r: .74, g: .71, b: .63 }, q = [[a[0], a[1] + y0, a[2]], [e[0], e[1] + y0, e[2]], [e[0], e[1] + y1, e[2]], [a[0], a[1] + y1, a[2]]]; for (const k of [0, 1, 2, 0, 2, 3]) { PP.push(...q[k]); CC.push(c.r, c.g, c.b); } } const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3)); jg.setAttribute('color', new THREE.Float32BufferAttribute(CC, 3)); jg.setAttribute('armor', new THREE.BufferAttribute(new Float32Array(PP.length / 3), 1)); jg.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(PP.length / 3).fill(3), 1)); jg.computeVertexNormals(); curtain = new THREE.Mesh(jg, W.staticMat); curtain.frustumCulled = false; scene.add(curtain);
    T.baskets && scene.remove(T.baskets); const bg = [0, 1, 2].map((i) => W.sp(cyl(.03, .03, 1.5, 5), '#1a1613', Math.cos(i * 2.09) * .2, .62, Math.sin(i * 2.09) * .2, { rz: Math.cos(i * 2.09) * .3, rx: -Math.sin(i * 2.09) * .3 })); bg.push(W.sp(cyl(.30, .16, .34, 9, true), '#14110f', 0, 1.25, 0)); for (let i = 0; i < 5; i++) bg.push(W.sp(cyl(.045, .045, .7, 5), '#3a2416', 0, 1.38, 0, { rz: 1.2 + i * .1, ry: i * 1.3 })); T.baskets = W.inst(mergeGeometries(bg), fires.map(([x, , z]) => [x, z, 0, 1.25]), 1); W.setFires(fires.map(([x, y, z]) => [x, y + .55, z]));
    T.VIS = VIS; T.total = total; T.resetCorpses(); return VIS; };
  // 接敵している組どうしを一対一に結ぶ。一度結んだ相手とは離れるまで組み続ける
  const WEI = { yari: 9, teppo: 5, yumi: 5, nimotsu: 0, kiba: 0 };
  // 半径内の点を元の列順で調べる。座標はそのまま保持し、格子は候補の絞り込みだけに使う。
  function contactGrid(radius) {
    // セル幅 > 直径。各点は周囲の検索範囲と重なる最大4セルに入る。
    const width = 2 * radius + 2, head = new Int32Array(128 * 128);
    const key = (i, j) => (i & 127) | ((j & 127) << 7); // 折り返しで増えた候補は元の式で除く
    let links = new Int32Array(0);
    const put = (k, i, j) => {
      const h = key(i, j);
      links[k] = head[h];
      head[h] = k;
    };
    return {
      reset(n) {
        if (!n) return; // 空の列には問い合わせない
        head.fill(-1);
        if (n * 4 > links.length) links = new Int32Array(256 * Math.ceil(n / 64));
      },
      // 配列の末尾から先頭へ追加する。同距離のときも、先に現れた点が勝つ。
      prepend(index, x, z) {
        const x0 = Math.floor((x - radius) / width), x1 = Math.floor((x + radius) / width);
        const z0 = Math.floor((z - radius) / width), z1 = Math.floor((z + radius) / width);
        const k = index * 4;
        put(k, x0, z0);
        if (x1 !== x0) put(k + 1, x1, z0);
        if (z1 !== z0) {
          put(k + 2, x0, z1);
          if (x1 !== x0) put(k + 3, x1, z1);
        }
      },
      first(x, z) { return head[key(Math.floor(x / width), Math.floor(z / width))]; },
      next(k) { return links[k]; }
    };
  }
  const matchGrid = contactGrid(18), frontGrids = Object.create(null);
  // 戦況は引くと1秒に数十回も進む。立つ場所をそのたびに決め直すと組が横一列で往復するので、決めた持ち場は実時間でしばらく守る
  let want = null, kept = new Map(), foeOf = new Map(), badAt = new Map(), firedAt = new Map(), clock = 0; const HOLD = 2.6;
  function settle(SIM, dt) {
    for (const g of SIM.cohorts) { const i = g.id * 8, w = want, kind = w[i + 4] > 0 ? 2 : w[i + 2] || w[i + 3] ? 1 : 0; let s = kept.get(g.id); if (!s || T.fresh) { kept.set(g.id, s = { kind, at: T.fresh ? -99 : clock }); for (let k = 0; k < 8; k++) duel[i + k] = w[i + k]; continue; }
      const gone = !g.n || g.phase === 'rout' || g.company.unit.routView || g.phase === 'march' && kind === 0 && s.kind > 0;
      if (kind !== s.kind) { if (!gone && kind < 2 && s.kind < 2 && clock - s.at < HOLD) continue; if (kind === 0) duel[i] = duel[i + 1] = 0; s.kind = kind; s.at = clock; if (kind) for (let k = 0; k < 4; k++) duel[i + k] = w[i + k]; }
      for (let k = 4; k < 8; k++) duel[i + k] = w[i + k];
      if (kind === 0) { duel[i + 2] = duel[i + 3] = 0; const ex = w[i] - duel[i], ez = w[i + 1] - duel[i + 1], l = hyp(ex, ez), m = gone ? l : Math.min(l, l < 1.5 && !(w[i] || w[i + 1]) ? l : dt * 2.2); if (l > 1e-4) { duel[i] += ex / l * m; duel[i + 1] += ez / l * m; } }
      else { const q = 1 - Math.exp(-dt * ((T.rate ?? 1) > 3 ? .8 : kind === 2 ? 4 : 1.1)); if (hyp(w[i] - duel[i], w[i + 1] - duel[i + 1]) > 40) { duel[i] = w[i]; duel[i + 1] = w[i + 1]; } for (let k = 0; k < 4; k++) duel[i + k] += (w[i + k] - duel[i + k]) * q; const l = hyp(duel[i + 2], duel[i + 3]); if (l < .3) { duel[i + 2] = w[i + 2]; duel[i + 3] = w[i + 3]; } else { duel[i + 2] /= l; duel[i + 3] /= l; } }
    }
    TU.tDuel.value.needsUpdate = true;
  }
  function pairUp(SIM, dt) {
    clock += dt; if (want?.length !== duel.length) { want = new Float32Array(duel.length); kept.clear(); foeOf.clear(); badAt.clear(); }
    if (T.pairT !== SIM.t || T.fresh) plan(SIM, want); settle(SIM, dt);
  }
  function plan(SIM, duel) {
    T.pairT = SIM.t; const C2 = SIM.cohorts, live = (g) => g && g.n > 3 && g.phase === 'contact' && !g.company.unit.routView, dist = (a, b) => hyp(a.x - b.x, a.z - b.z), side = (g) => g.company.unit.side;
    for (const [a, b] of [...pairOf]) { const A = C2[a], B = C2[b], ok = live(A) && live(B) && dist(A, B) <= 21, lost = (g) => !g || !(g.n > 3) || g.phase === 'rout' || g.company.unit.routView; if (ok) { badAt.delete(a); continue; } const t0 = badAt.get(a) ?? clock; badAt.set(a, t0); if (T.fresh || lost(A) || lost(B) || dist(A, B) > 34 || clock - t0 > 1.4) { pairOf.delete(a); pairOf.delete(b); badAt.delete(a); badAt.delete(b); } } // 判定が一瞬外れただけでは相手を替えない
    const cs = C2.filter((g) => live(g) || pairOf.has(g.id)); duel.fill(0);
    matchGrid.reset(cs.length);
    for (let i = cs.length - 1; i >= 0; i--) matchGrid.prepend(i, cs[i].x, cs[i].z);
    for (const g of cs) {
      if (pairOf.has(g.id) || !WEI[g.role]) continue;
      const h = C2[g.contactWith];
      let best = live(h) && !pairOf.has(h.id) && WEI[h.role] && side(h) !== side(g) && dist(g, h) < 18 ? h : null, bd = 17;
      if (!best) for (let k = matchGrid.first(g.x, g.z); k >= 0; k = matchGrid.next(k)) {
        const e = cs[k >> 2];
        if (side(e) === side(g) || pairOf.has(e.id) || !WEI[e.role]) continue;
        const d = dist(e, g);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) { pairOf.set(g.id, best.id); pairOf.set(best.id, g.id); }
    }
    for (const g of cs) { let o = C2[pairOf.get(g.id)]; if (!o) { const f = foeOf.get(g.id), h = C2[f?.id]; if (f && h?.n && h.phase !== 'rout' && !h.company.unit.routView && dist(g, h) < 34 && clock - f.at < 6) o = h; else if ((o = C2[g.contactWith])) foeOf.set(g.id, { id: o.id, at: clock }); } if (!o) continue; const paired = pairOf.has(g.id), first = paired ? g.id < o.id : true, i = g.id * 8, dx = g.x - o.x, dz = g.z - o.z, l = hyp(dx, dz) || 1; duel[i] = (g.x + o.x) / 2; duel[i + 1] = (g.z + o.z) / 2; duel[i + 2] = dx / l; duel[i + 3] = dz / l; duel[i + 4] = paired ? Math.min(WEI[g.role], WEI[o.role], Math.floor(Math.min(g.n, o.n) * .5)) : 0; duel[i + 5] = Math.min(g.id, o.id) % 97; duel[i + 6] = first ? 0 : 1; duel[i + 7] = g.role === 'yari' && o.role === 'yari' ? 1 : 0; }
    for (const u of T.natural && !T.staged ? SIM.units : []) { const h = OBS.of?.[u.id]; if (!h || !u.fixedHQ || u.moving || u.routView || u.status === 'rout' || u.status === 'gone') continue; let b = null, bd = 90; for (const g of u.cohorts) { if (g.band !== 'honjin' || !(g.n > 20) || g.phase === 'contact' || g.phase === 'rout' || pairOf.has(g.id)) continue; const d = hyp(g.x - h[0], g.z - h[1]) - (OBS.side?.[u.id] === g.id ? 25 : 0); if (d < bd) { bd = d; b = g; } } (OBS.side ??= {})[u.id] = b?.id; if (b) { duel[b.id * 8] = h[0] - b.x; duel[b.id * 8 + 1] = h[1] - b.z; } }
    // 控えの隊は、味方の戦う帯に重ならない所まで下がって立つ。引いて見ても、組み合う者たちと地面が見える
    if (T.spread !== false && cs.length) {
      const F = { W: [], E: [] };
      for (const g of cs) {
        const i = g.id * 8;
        if (duel[i + 2] || duel[i + 3]) (F[side(g)] ??= []).push([duel[i], duel[i + 1], duel[i + 2], duel[i + 3]]);
      }
      for (const s of Object.keys(F)) {
        const L = F[s], grid = frontGrids[s] ??= contactGrid(37); // √1300 < 37m
        grid.reset(L.length);
        for (let i = L.length - 1; i >= 0; i--) grid.prepend(i, L[i][0], L[i][1]);
      }
      for (const g of C2) {
        if (!g.n || g.post || g.phase === 'contact' || pairOf.has(g.id) || g.phase === 'rout' || g.company.unit.routView || g.company.unit.status === 'gone' || g.company.unit.status === 'rout' || OBS.side?.[g.company.unit.id] === g.id) continue;
        const s = side(g), L = F[s];
        if (!L?.length) continue;
        const grid = frontGrids[s];
        let x = g.x, z = g.z;
        for (let n = 0; n < 2; n++) {
          let w = null, m = 27;
          // 押し出された後は新しい座標で引き直す。近傍の判定式は元のまま。
          for (let k = grid.first(x, z); k >= 0; k = grid.next(k)) {
            const f = L[k >> 2], ex = x - f[0], ez = z - f[1];
            if (ex * ex + ez * ez > 1300 || Math.abs(ex * f[3] - ez * f[2]) > 17) continue;
            const d = ex * f[2] + ez * f[3];
            if (d < m && d > -14) { m = d; w = f; }
          }
          if (!w) break;
          x += w[2] * (27 - m); z += w[3] * (27 - m);
        }
        duel[g.id * 8] = x - g.x; duel[g.id * 8 + 1] = z - g.z;
      }
    }
  }
  // 戦闘・射撃の度合いを組ごとになめらかに変える
  T.anim = SHARED.uAnim; T.agents = makeAgents({ TU, CL, ZE, U, heightAt, state, T, tex, K, cohorts: () => cohorts, pairOf: () => pairOf, duel: () => duel, fight: () => fight, PW, IW });
  // 大将のいる所。本陣を据えている間はそこに、動く間は旗本の組の中に。組が尽きたら近くの組へ移る
  const follow = (l, u, home, dt, a) => {
    if (!T.natural || T.staged) { l.fx = undefined; return home; }
    let g = l.g; if (!g || g.n <= 0 || !u.cohorts.includes(g)) { const X = l.fx ?? home[0], Z = l.fz ?? home[1]; let b = 1e18; g = null; for (const c of u.cohorts) if (c.n > 0) { const d = hyp(c.x - X, c.z - Z) + (c.band === 'honjin' ? 0 : 60); if (d < b) { b = d; g = c; } } l.g = g; }
    if (u.held && hyp(l.fx - home[0], l.fz - home[1]) < 80) { l.fv = 0; return [l.fx, l.fz]; }
    const camp = !g || (u.fixedHQ && !u.moving && u.status !== 'rout'), tg = camp ? home : [g.px + (g.x - g.px) * a, g.pz + (g.z - g.pz) * a], [tx, tz] = camp ? home : OBS.clear(tg[0], tg[1], 3) ?? tg;
    const dx = tx - l.fx, dz = tz - l.fz, L = hyp(dx, dz);
    if (l.fx === undefined || T.fresh || !(L < 200)) { l.fx = tx; l.fz = tz; l.fv = 0; return [tx, tz]; }
    const s = TU.uScale.value[0], c = T.camera?.position, D = c ? hyp(l.fx - c.x, c.y - heightAt(l.fx, l.fz), l.fz - c.z) / T.loose : 1, rel = Math.max(1, D * D) * (1 + Math.max(0, L - 35) * .06), run = u.status === 'rout' ? 9.6 : 3.9;
    const w = OBS.via(l.fx, l.fz, tx, tz, 2.5), wx = w ? w[0] - l.fx : dx, wz = w ? w[1] - l.fz : dz, wl = w ? Math.max(.01, hyp(wx, wz)) : L; const want = L < .3 * s ? 0 : Math.min(L * 1.6, run * s * rel); l.fv += Math.max(-6 * s * rel * dt, Math.min(3.4 * s * rel * dt, want - l.fv)); const k = wl > 1e-4 ? Math.min(1, l.fv * dt / wl) : 0; l.fx += wx * k; l.fz += wz * k; return [l.fx, l.fz];
  };
  const placeLeads = (dt, a, marchPosition) => {
    for (const l of T.leads) { const u = l.u, m = u.march, p = follow(l, u, marchPosition(m, l.l[0], l.l[1], a), dt, a), V = T.VIS.find((v) => v.unitId === u.id), r = V.mats.uni.uRout.value, yaw = m.prevLook[1] + (m.look[1] - m.prevLook[1]) * a, x = (p.x ?? p[0]) + r.x * r.z, z = (p.z ?? p[1]) + r.y * r.z, i = l.i * 4, o = lead[i + 512]; const sp = hyp(x - lead[i], z - lead[i + 1]); lead[i] = x; lead[i + 1] = z; lead[i + 2] = yaw; lead[i + 3] = V.vis * (1 - THREE.MathUtils.smoothstep(r.z, 5.5, 7)); lead[512 + i + 1] += (Math.min(1, sp / Math.max(dt, .01) / 3) - lead[512 + i + 1]) * Math.min(1, dt * 4); l.x = x; l.z = z; l.vis = lead[i + 3]; } };
  let ledNow = false; T.leadStep = (SIM, dt, a, marchPosition) => { for (const l of T.leads) l.u = SIM.byId[l.u.id] ?? l.u; placeLeads(dt, a, marchPosition); ledNow = true; };
  T.update = (SIM, dt, a, marchPosition, uAnim) => { T.alpha = a; if (T.bound !== SIM) { T.bound = SIM; cohorts.forEach((c, i) => { c.g = SIM.cohorts[i]; }); for (const l of T.leads) l.u = SIM.byId[l.u.id] ?? l.u; pairOf.clear(); T.pairT = -1; kept.clear(); foeOf.clear(); badAt.clear(); firedAt.clear(); } const fire = new Set(); for (const u of SIM.units) if (u.shooters && !u.routView && u.status !== 'gone') for (const g of u.shooters) fire.add(g.id); if (T.fireMore) for (const id of T.fireMore) { const g = SIM.cohorts[id]; if (g?.n && g.phase !== 'rout' && !g.company.unit.routView) fire.add(id); } T.fire = fire; const k = 1 - Math.exp(-dt * 2.6), q = T.fresh ? 1 : k; for (const { g } of cohorts) { const i = g.id * 4, live = g.n > 0 && g.phase !== 'rout' && !g.company.unit.routView, c = live && (g.phase === 'contact' || kept.get(g.id)?.kind > 0) ? 1 : 0; if (fire.has(g.id)) firedAt.set(g.id, clock); const f = live && clock - (firedAt.get(g.id) ?? -99) < ((T.rate ?? 1) > 3 ? 2.6 : .05) ? 1 : 0; /* 持ち場の判断（settle）とそろえる。引いて時間が速い時は、撃つ・止むの細かい切り替わりも追わない */ fight[i] += ((g.role === 'teppo' ? c * (1 - f) * .6 : c) - fight[i]) * q; fight[i + 1] += (f - fight[i + 1]) * q; { const h = g.band === 'honjin' && OBS.of[g.company.unit.id]; fight[i + 3] = h && (OBS.side?.[g.company.unit.id] === g.id || hyp(g.x - h[0], g.z - h[1]) < 14) && g.company.unit.status !== 'rout' && hyp(g.x - g.px, g.z - g.pz) < .5 ? 1 : 0; } fight[i + 2] += ((!c && g.phase === 'march' && g.company.unit.contacts?.length ? 1 : 0) - fight[i + 2]) * q; }
    pairUp(SIM, dt); TU.tFight.value.needsUpdate = true;
    if (!ledNow) placeLeads(dt, a, marchPosition); ledNow = false; TU.tLead.value.needsUpdate = true; };
  T.P2 = () => P2[hi]; T.U = TU, T.E = U, T.G = gridRT, T.partsOf = (id) => cohorts[id].parts;
  // 撃っている組（鉄砲・弓）と、その撃つ先
  T.firing = () => cohorts.filter((c) => c.g.n > 8 && (c.g.role === 'teppo' || c.g.role === 'yumi') && (fight[c.g.id * 4 + 1] > .3 || (fight[c.g.id * 4] > .3 && pairOf.has(c.g.id)))).map((c) => c.g);
  T.duels = () => [...pairOf].filter(([a, b]) => a < b).map(([a, b]) => { const i = a * 8; return { a: cohorts[a].g, b: cohorts[b].g, x: duel[i], z: duel[i + 1], dx: duel[i + 2], dz: duel[i + 3], k: duel[i + 4], kind: duel[i + 7] }; });
  // 踏み荒らし：兵と馬の足が着いた所を、上から見た一枚の絵に溜めていく。草はそこで倒れ、土がのぞく
  const trRT = new THREE.WebGLRenderTarget(1536, 1536, { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }), trMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { tS0: { value: null }, tS1: { value: null }, tInst: TU.tInst, uTr: U.uTr },
    vertexShader: `precision highp float; precision highp int; precision highp sampler2D; in float gid; uniform sampler2D tS0,tS1,tInst; uniform vec4 uTr; flat out vec4 o1; flat out vec2 o2;
    void main(){ gl_Position=vec4(9,9,9,1); gl_PointSize=1.; o1=vec4(0); o2=vec2(0); int id=int(gid); ivec2 q=ivec2(id%${PW},id/${PW}); vec4 a=texelFetch(tS0,q,0),b=texelFetch(tS1,q,0); if(b.x<=0.||b.y<.3) return; vec2 u=(a.xz-uTr.xy)/uTr.z; if(any(greaterThan(abs(u),vec2(.5)))) return; vec4 ii=texelFetch(tInst,ivec2((id*2)%${IW}+1,(id*2)/${IW}),0); int t=int(ii.z)%16; bool h=t==4||t==7; float w=h?4.2:1.7; o1=vec4(a.w,b.w,b.z,h?1.:0.); o2=vec2(w,ii.w); gl_PointSize=w/uTr.z*1536.; gl_Position=vec4(u*2.,0.,1.); }`,
    fragmentShader: `precision highp float; flat in vec4 o1; flat in vec2 o2; out vec4 o; void main(){ vec2 d=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*o2.x,f=vec2(sin(o1.x),cos(o1.x)); vec2 q=vec2(dot(d,vec2(f.y,-f.x)),dot(d,f)); float k=0.; bool H=o1.w>.5; for(int i=0;i<(H?4:2);i++){ float s=i%2==0?1.:-1.,u=H?(i<2?1.15:-1.05):s*.10; float ph=fract(o1.y+(s>0.?0.:.5)+(H&&i>1?.3:0.)); if(o1.z>.4&&abs(ph-.25)>.16) continue; k=max(k,smoothstep(1.,.45,length((q-vec2(s*(H?.26:.19),u))/(H?vec2(.24,.28):vec2(.15,.27))))); } float w=smoothstep(H?1.5:.70,H?.5:.15,length(q*vec2(1.3,H?.75:1.)))*.42; o=vec4(max(k,w),k,0.,1.); }` });
  const trPts = new THREE.Points(gridGeo, trMat), trScene = new THREE.Scene(); trPts.frustumCulled = false; trScene.add(trPts); U.tTr.value = trRT.texture; let trClear = false;
  T.tramp = (x, z, size = 0, base = 0) => { U.uTr.value.set(x, z, size, base); trClear = true; };
  const drawTramp = (r, c) => { if (!(U.uTr.value.z > 0)) return; const o = r.getRenderTarget(), ac = r.autoClear; trMat.uniforms.tS0.value = c.textures[0]; trMat.uniforms.tS1.value = c.textures[1]; r.setRenderTarget(trRT); if (trClear) { r.setClearColor(0, 0); r.clear(); trClear = false; } r.autoClear = false; r.render(trScene, gridCam); r.autoClear = ac; r.setRenderTarget(o); };
  // 引いた画の兵の影：一人を点ひとつで、日差しの向きへ伸びた影の形にして、上から見た一枚の絵に描く。兵の形を影用に描き直すより軽い
  const csRT = new THREE.WebGLRenderTarget(4096, 4096, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }), csMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: { tS0: { value: null }, tS1: { value: null }, tInst: TU.tInst, uCs: U.uCs, uSun: { value: new THREE.Vector4() } },
    vertexShader: `precision highp float; precision highp int; precision highp sampler2D; in float gid; uniform sampler2D tS0,tS1,tInst; uniform vec4 uCs,uSun; flat out vec4 o1; flat out vec2 o2;
    void main(){ gl_Position=vec4(9,9,9,1); gl_PointSize=1.; o1=vec4(0); o2=vec2(0); int id=int(gid); ivec2 q=ivec2(id%${PW},id/${PW}); vec4 a=texelFetch(tS0,q,0),b=texelFetch(tS1,q,0); if(b.x<=0.||b.y<.05) return; int t=int(texelFetch(tInst,ivec2((id*2)%${IW}+1,(id*2)/${IW}),0).z)%16; bool h=t==4||t==7; float S=uSun.w,H=(h?2.5:t==6?3.1:1.75)*S,l=min(H*uSun.z,13.),tx=uCs.z/4096.,r=(h?.62:.40)*S,R=max(r,tx*.9); vec2 c=a.xz+uSun.xy*l*.5,u=(c-uCs.xy)/uCs.z; if(any(greaterThan(abs(u),vec2(.5)))) return; float w=l+R*2.5; o1=vec4(l*.5,R,w,min(1.,b.y)*mix(1.,r/R,.7)); gl_PointSize=w/tx; gl_Position=vec4(u*2.,0.,1.); }`,
    fragmentShader: `precision highp float; flat in vec4 o1; uniform vec4 uSun; out vec4 o; void main(){ vec2 d=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*o1.z; float x=dot(d,uSun.xy),y=dot(d,vec2(uSun.y,-uSun.x)); float k=length(vec2(x-clamp(x,-o1.x,o1.x),y))/o1.y; o=vec4(smoothstep(1.25,.45,k)*o1.w*mix(1.,.62,smoothstep(-o1.x,o1.x,x))); }` });
  const csPts = new THREE.Points(gridGeo, csMat), csScene = new THREE.Scene(), csDir = new THREE.Vector3(); csPts.frustumCulled = false; csScene.add(csPts); U.tCs.value = csRT.texture;
  T.crowd = (r, cam, on = true) => { const L = U.uSunDir.value, c = U.uCs.value, inf = U.uShInfo.value; if (!on || !(inf[1].x > .4) || L.y < .02 || !P2.length) { c.z = 0; return; }
    cam.getWorldDirection(csDir); const h = Math.max(5, cam.position.y - heightAt(cam.position.x, cam.position.z)), D = Math.min(2600, h / Math.max(.05, -csDir.y)), k = D * hyp(csDir.x, csDir.z) / (hyp(csDir.x, csDir.z) || 1), size = 2 ** (Math.ceil(Math.log2(Math.min(6200, Math.max(500, D * 2.5))) * 2) / 2), tx = size / 4096, f = (v) => Math.round(v / tx) * tx;
    c.set(f(cam.position.x + csDir.x * k), f(cam.position.z + csDir.z * k), size, 0); const l = hyp(L.x, L.z) || 1; csMat.uniforms.uSun.value.set(-L.x / l, -L.z / l, l / L.y, state.scale); csMat.uniforms.tS0.value = P2[hi].textures[0]; csMat.uniforms.tS1.value = P2[hi].textures[1];
    const o = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(csRT); r.setClearColor(0, 0); r.clear(); r.autoClear = false; r.render(csScene, gridCam); r.autoClear = ac; r.setRenderTarget(o); };
  for (const m of [mats[0], mats[1], matH, matF, matX]) m.userData.near = true; // 寄った時だけ使う材
  T.warmList = () => [[mkPose(8), pose.scene], [gridRT, gridScene], [trRT, trScene], [csRT, csScene]];
  // 群衆の方式。false で前の追い方（?crowd=old）。staged は予告編など、前の追い方で組んだ場面
  T.natural = new URLSearchParams(location.search).get('crowd') !== 'old'; T.staged = false; T.loose = 420; T.camera = null;
  T.runPose = (r, dt = 0, rate = 0) => { const u = pose.u; if (T.natural && !T.staged) OBS.bake(); OBS.off = !T.natural; u.uOb.value.w = T.natural && !T.staged && OBS.ms ? 1 : 0; u.uCrowd.value = T.natural && !T.staged ? 1 : 0; u.uLoose.value = T.loose; if (T.camera) u.uSee.value.multiplyMatrices(T.camera.projectionMatrix, T.camera.matrixWorldInverse); const step = () => { hi ^= 1; const c = P2[hi], p = P2[hi ^ 1]; u.tS0.value = p.textures[0]; u.tS1.value = p.textures[1]; u.tS2.value = p.textures[2]; if (u.uDt.value > 0 && !u.uFresh.value) drawGrid(r, p); else TU.uGrid.value.z = 0; pose.run(r, c); };
    { const Q = T.fence, A = u.uFnA.value; if (Q?.on && (u.uCrowd.value || rate < 6)) (Q.all ?? [Q]).forEach((q, i) => { A.set(q.geo, i * 16); A.set(q.rows, i * 16 + 4); A.set(q.par, i * 16 + 8); A.set(q.span, i * 16 + 12); u.uFnI.value.set(q.bits, i * 2); }); else A.fill(0); }
    if (T.fresh) { T.freshId = (T.freshId ?? 0) + 1; u.uFresh.value = 1; u.uDt.value = 0; step(); step(); u.uFresh.value = 0; u.uVmax.value = 9; u.uRate.value = 1; u.uDt.value = .05; for (let i = 0, n = T.warm || 60; i < n; i++) { TU.uAct.value += .05; T.agents.tick(r, .05, 1, P2[hi]); step(); } T.fresh = 0; T.agents.settled(); } // 場面を移した直後は、少し先まで進めて持ち場につかせる
    TU.uActP.value = TU.uAct.value; TU.uAct.value += dt; T.agents.tick(r, dt, rate, P2[hi]); T.rate = rate; u.uDt.value = dt; u.uVmax.value = 8.2 + rate * 2.6; u.uRate.value = rate; step(); nearRead(r, P2[hi]); drawTramp(r, P2[hi]); const c = P2[hi], p = P2[hi ^ 1]; for (let i = 0; i < 3; i++) { TU['tP' + i].value = c.textures[i]; TU['tQ' + i].value = p.textures[i]; } };
  // 群れのまま動く隊（時計が速い時、個別に動かす人数があふれた時）は、一人ずつの居場所を GPU しか知らない。画面の近くに映る隊だけ、描画を止めずに読み戻す
  const NR = T.near = { want: [], at: new Map(), pend: null, src: null, t: 0 }, nearList = (ids, B, h) => { NR.at.clear(); for (const id of ids) { const c = cohorts[id], L = []; if (!c) continue; for (const p of c.parts) for (let i = p.s; i < p.s + p.n; i++) { const r = NR.rows.get(Math.floor(i / PW)), o = (r * PW + i % PW) * 4; if (r === undefined || !(B[1][o] > 0)) continue; L.push({ id: i, type: p.t, x: B[0][o], z: B[0][o + 2], ex: B[1][o + 1] }); } NR.at.set(id, { list: L }); } };
  let nearCPU = null;
  const nearRead = (r, rt) => { const gl = r.getContext(), take = () => { const { buf, f, n, ids, src } = NR.pend; gl.deleteSync(f); const B = nearCPU?.[0].length === n / 4 ? nearCPU : (nearCPU = [new Float32Array(n / 4), new Float32Array(n / 4)]); for (let i = 0; i < buf.length; i++) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf[i]); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, B[i]); gl.deleteBuffer(buf[i]); } gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); NR.pend = null; if (src === cohorts) nearList(ids, B); };
    if (NR.pend && (globalThis.__manual || gl.clientWaitSync(NR.pend.f, 0, 0) !== gl.TIMEOUT_EXPIRED)) take(); /* 手で一コマずつ進める時は、必ず次のコマで受け取って同じ画にする */ if (!NR.want.length) { if (!NR.pend) NR.at.clear(); return; } if (NR.pend) return;
    const ids = NR.want, rows = new Map(); for (const id of ids) for (const p of cohorts[id]?.parts ?? []) for (let y = Math.floor(p.s / PW); y <= Math.floor((p.s + p.n - 1) / PW); y++) if (!rows.has(y)) rows.set(y, rows.size); const runs = [], ys = [...rows.keys()].sort((a,b) => a - b);
    for (let k = 0; k < ys.length; k++) { const y = ys[k], last = runs[runs.length - 1]; rows.set(y, k); if (last && last[0] + last[1] === y) last[1]++; else runs.push([y, 1, k]); } NR.rows = rows; const w = PW * 16, n = rows.size * w, o = r.getRenderTarget(); r.setRenderTarget(rt); const buf = [0, 1].map((i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); for (const [y, h, k] of runs) gl.readPixels(0, y, PW, h, gl.RGBA, gl.FLOAT, k * w); return b; }); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.setRenderTarget(o); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); NR.pend = { buf, f, n, ids, src: cohorts }; if (NR.cut && globalThis.__manual) take(); NR.cut = false; /* 通常の再生では GPU を待たない。寄った直後の数コマだけ粗い段で始まる */ };
  const fr = new THREE.Frustum(), sp = new THREE.Sphere(), pm = new THREE.Matrix4();
  const HS = new Set(), HF = new Map(), BIG = [1, 1, 1, 1, 1.3, 1, 1, 1.3], FL = []; /* BIG：馬は人より大きく映るので、その分だけ遠くまで細かい段を使う */ let next = [];
  const fade = (d, m) => { const k = Math.max(0, Math.min(1, (m - d) / (m * .12))); return Math.round(k * 16); };
  // Limit crossing-boundary pops without changing the set of visible/near actors or the count of each rank.
function stableRanks(rows,k,prior){const scores=[.89,.93,.96,.98,1],bucket=r=>r===0?0:r<3?1:r<8?2:r<18?3:4;const a=Array.from({length:k},(_,i)=>[rows[i][0]*(scores[prior.get(rows[i][1])]??1),rows[i][1],i]);a.sort((a,b)=>a[0]-b[0]||a[2]-b[2]);return {rank:new Map(a.map((v,i)=>[v[1],i])),next:new Map(a.map((v,i)=>[v[1],bucket(i)]))};}

  let prevVisualRank=new Map(),denseHero=false;
  let visualCamera=null;const crowdCuts=[[280,32,7],[370,50,5],[500,50,10],[550,65,7]];const minLODForScreen=(ty,base,x,y,z,margin,sh)=>{
    // Main camera only. Shadow-caster categories, commander geometry, near-skin data and independently simulated poses are untouched.
    if(!T.backgroundBudget||sh>=0||!visualCamera||ty>5)return base;
    const m=visualCamera.matrixWorldInverse.elements, depth=Math.max(.05,-(m[2]*x+m[6]*y+m[10]*z+m[14])-margin);
    // Physical screen-pixel height normalized to 1080 lines. Apply camera zoom via projection; a wide cohort uses its NEAREST possible member.
    const h=(ty===4?2.8:1.75)*TU.uScale.value[ty],pixel=540*visualCamera.projectionMatrix.elements[5]*h/depth, horse=ty===4;
    const q=crowdCuts[(T.backgroundBudget>=.9?2:0)+(horse?1:0)];
    return Math.max(base,pixel>=q[0]?0:pixel>=q[1]?1:pixel>=q[2]?2:3);
  };
  T.lod = (view, cam, bias) => {if(view==='main')visualCamera=cam;
    let branch='other';const bj=T.debugBranches?((T.branchStats??={})[view]={}):null;
    const shadowLevel=(ty,l,x,y,z,margin)=>{
      if(sh!==0||!T.simplifyShadows||l!==1||ty>5||!visualCamera)return l;
      const main=visualCamera.matrixWorldInverse.elements, near=-(main[2]*x+main[6]*y+main[10]*z+main[14])-margin;
      const h=(ty===4?2.8:1.75)*TU.uScale.value[ty];
      const px=540*visualCamera.projectionMatrix.elements[5]*h/Math.max(.05,near-h*3);
      const shadowPx=(eng.Q.shadow*.5)*Math.abs(cam.projectionMatrix.elements[5])*h;
      const d=Math.hypot(x-e.x,y-e.y,z-e.z),npx=540*visualCamera.projectionMatrix.elements[5]*h/Math.max(1,d-.35*margin-h*3);
      if(npx>(ty===4?185:145))return l; if(npx<42&&shadowPx<112)return 2;return regFast?4:l;
    };  pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm, cam.coordinateSystem, cam.reversedDepth); const e = U.uCam.value, sh = view[0] === 's' ? +view[1] : -1, zm = Math.max(.22, Math.tan(cam.fov ? cam.fov * Math.PI / 360 : .344) / .344), zf = sh < 0 ? (T.zoom = Math.min(1, zm)) : T.zoom ?? 1, A = [24 * Math.min(bias, 1.6) / zf, 92 * bias / zf, 480 * bias / zf];
    const cs = sh >= 0 && CULL.sh, vis = () => fr.intersectsSphere(sp) && (!cs || CULL.casts(sp.center.x, sp.center.y, sp.center.z, sp.radius, sp.center.y + sp.radius + 3, CULL.m)); if (sh >= 0) lodCorpses(view, sh, e, A); let skinZ = Infinity; // いちばん近い、作り込んだ人までの距離。肌の散乱を動かすかを決める
    const crowd = (id) => NR.at.get(id);
    if (sh < 0) { tick++; HS.clear(); HF.clear(); FL.length = 0; for (const h of [...HM, ...extraH, ...NEAR.values()]) if (h) h.n = 0; const e0 = cam.position, RH = 20 * Math.min(bias, 1.8) / zf, L = [], own = T.agents?.mem();
      const see = (a) => { if (a.ex < .5 || a.veil || !HM[a.type]) return; const d = hyp(a.x - e0.x, a.z - e0.z), q = d / BIG[a.type]; if (q > RH) return; sp.center.set(a.x, heightAt(a.x, a.z) + 1.6, a.z); sp.radius = 3.2; if (fr.intersectsSphere(sp)) { const v=cam.matrixWorldInverse.elements, depth=-(v[2]*sp.center.x+v[6]*sp.center.y+v[10]*sp.center.z+v[14]);
        const px=Math.max(0,U.uRes.value.y*cam.projectionMatrix.elements[5])*(a.type===4?2.8:1.75)*TU.uScale.value[a.type]/(2*Math.max(.01,depth));
        const sy=TU.uScale.value[a.type],fy=sp.center.y-1.6+(a.type===4?2.45:1.56)*sy,full=pm.elements,cw=full[3]*a.x+full[7]*fy+full[11]*a.z+full[15];
        const nx=(full[0]*a.x+full[4]*fy+full[8]*a.z+full[12])/cw,ny=(full[1]*a.x+full[5]*fy+full[9]*a.z+full[13])/cw;
        const faceVisible=cw>0&&Math.abs(nx)<1.05&&Math.abs(ny)<1.08, sal=Math.abs(nx)<.76&&Math.abs(ny)<.85?1:.76;
        const fp=faceVisible?px*Math.min(1,1080/Math.max(1,U.uRes.value.y))*sal:0;
        L.push([q,a.id,a.type,d,px,fp]); } };
      if (T.hero) { for (const G of own?.values() ?? []) for (const a of G.list) see(a); for (const [id, G] of NR.at) if (!own?.has(id)) for (const a of G.list) see(a); } L.sort((a, b) => a[0] - b[0]);
      // 作り込んだ馬は人の三倍近い三角形を持つので、枠もその分だけ使う。枠からあふれる所を境にして、なだらかに粗い段へ替える
      let use = 0, k = 0; for (; k < L.length; k++) { use += L[k][2] === 4 ? 2.6 : 1; if (use > T.hMax) break; } const lim = Math.min(RH, L[k]?.[0] ?? RH); denseHero=k>=12||(denseHero&&k>9);const keep=T.hMidPreset==='crowd4k'&&denseHero?stableRanks(L,k,prevVisualRank):null;prevVisualRank=keep?.next??new Map(); for (let i = 0; i < k; i++) { const [q,id,t,d,px,fp]=L[i], w=fade(q,lim), band0=T.hMid&&HMid[t]?.length===5?pickBand(px,hPrev.get(id),T.hMidPreset,t===4,U.uRes.value.y,keep?.rank.get(id)??i,denseHero?Math.max(12,k):k):0,
     band=!T.protectFaces?band0:Math.min(band0,fp>=665?0:fp>=355?1:fp>=220?2:fp>=145?3:5), h=band?HMid[t][band-1]:HM[t];hPrev.set(id,band); if (!w || h.n >= 400) continue; HS.add(id); if (t !== 4) skinZ = Math.min(skinZ, Math.hypot(d, e0.y - heightAt(e0.x, e0.z) - 2.2)); if (w < 16) HF.set(id, w); h.a.array[h.n++] = id + (w < 16 ? w / 32 : 0); if (t === 4 && w === 16) FL.push([d, id]); }
      skinZ = Math.min(skinZ, pickFallen(cam, Math.max(0, Math.floor(T.hMax - use)), k)); lodCorpses(view, sh, e, A); }
    for (const t of meshes) { const b = t.buf[view] ??= { a: new THREE.InstancedBufferAttribute(new Float32Array(2048), 1).setUsage(THREE.DynamicDrawUsage), n: 0 }; b.n = 0; b.lo = 1e9; b.hi = 0; } if (sh === 3 || (sh >= 0 && U.uCs.value.z > 0 && U.uShInfo.value[sh].x > 1)) { /* 一マスが兵より粗い影の絵には、描いても写らない */ for (const t of meshes) t.m.visible = false; return; }
    const fov = (cam.fov ?? 38) * Math.PI / 360;
    if (sh < 0) T.regularPx = (eng.r.domElement.height || 1080) * state.scale * 1.7 / (2 * Math.tan(fov));
    const reg = (l, d) => l === 1 && regMid && (T.regularPx ?? 1600) / Math.max(1, d) <= T.regularLimits.mid ? 4
      : l === 0 && regCompact && (T.regularPx ?? 1600) / Math.max(1, d) <= T.regularLimits.compact ? 5
      : l === 1 && regCompact && (T.regularPx ?? 1600) / Math.max(1, d) <= T.regularLimits.r1 ? 6 : l;
    const put = (ty, l, s, n) => putM(l === 4 ? REGM[ty] ?? ty * 4 + 1 : l === 5 ? REGC[ty] ?? ty * 4 : l === 6 ? REG1[ty] ?? ty * 4 + 1 : ty * 4 + l, s, n), putM = (mi, s, n) => { if(bj&&mi<40){const tag=branch+'/'+(mi>>2)+'/'+(mi%4);bj[tag]=(bj[tag]||0)+n;} const b = meshes[mi].buf[view]; if (b.n + n > b.a.count) { const a = new Float32Array(Math.max(b.a.count * 2, b.n + n)); a.set(b.a.array.subarray(0, b.n)); b.a = new THREE.InstancedBufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage); } const a = b.a.array, o = b.n; let lo = b.lo, hi = b.hi; for (let i = 0; i < n; i++) if (a[o + i] !== s + i) { a[o + i] = Math.fround(s + i); if (o + i < lo) lo = o + i; if (o + i >= hi) hi = o + i + 1; } b.lo = lo; b.hi = hi; b.n += n; };
    let heroBlocks; const putH = (ty, l, s, n) => { if (sh >= 0 || !HS.size) { put(ty, l, s, n); return; }
      if (!heroBlocks) { heroBlocks = new Uint8Array(Math.ceil(count / 64)); for (const id of HS) heroBlocks[Math.floor(id / 64)] = 1; }
      let check = false; for (let k = Math.floor(s / 64), end = Math.floor((s + n - 1) / 64); k <= end; k++) if (heroBlocks[k]) { check = true; break; }
      if (!check) { put(ty, l, s, n); return; } let a = s; for (let i = s; i <= s + n; i++) if (i === s + n || HS.has(i)) { if (i > a) put(ty, l, a, i - a); if (i < s + n && HF.has(i)) put(ty, l, i + .5 + HF.get(i) / 32, 1); a = i + 1; } };
    // 一人ずつ動く隊は、画面に入る者だけを、その人までの距離に合う細かさで描く
    const own = T.spread !== false && !T.agents?.stage ? T.agents.mem() : null, solo = (G, parts) => { const at = T.at ??= []; for (const a of G.list) at[a.id] = a; for (const p of parts) for (let i = p.s; i < p.s + p.n; i++) { const a = at[i]; if (!a) { put(p.t, 2, i, 1); continue; } const hf = sh < 0 ? HF.get(i) : 0; if (sh < 0 && !hf && HS.has(i)) continue; let h = a.hy; if (a.hx !== a.x || a.hz !== a.z) { a.hx = a.x; a.hz = a.z; h = a.hy = heightAt(a.x, a.z); } sp.center.set(a.x, h + 2.4, a.z); sp.radius = 6.5; if (!vis()) continue; const d = hyp(a.x - e.x, h + 1.6 - e.y, a.z - e.z) / (p.t === 4 ? 1.3 : 1); let l = d < A[0] * 1.35 ? 0 : d < A[1] ? 1 : d < A[2] ? 2 : 3; l=minLODForScreen(p.t,l,a.x,h+1.5,a.z,0,sh); if (hf) { put(p.t, reg(l,d), i + .5 + hf / 32, 1); continue; } if (sh < 0 && p.t === 4 && l < 2) { const w = fade(d, l ? A[1] : A[0] * 1.35); if (w < 16) { if (w) put(4, reg(l,d), i + w / 32, 1); put(4, reg(l+1,d), i + (w ? .5 + w / 32 : 0), 1); continue; } } if (sh === 0) l = shadowLevel(p.t,Math.max(1,l),a.x,h+1.5,a.z,0); else if (sh === 1) l = Math.max(2, l); else if (sh === 2) l = 3; put(p.t, reg(l,d), i, 1); } for (const a of G.list) at[a.id] = undefined; };
    let seen = 0; if (sh < 0) next = []; for (const { g, parts } of cohorts) { const sg = T.agents?.stage; if (sg) { if (sg.ids.has(g.id)) { branch='staged';for (const p of parts) if (p.t !== 6) putH(p.t, sh >= 0 ? (sh === 2 ? 3 : 1) : sg.lod?.(g.id) ?? 0, p.s, p.n); continue; } if (sg.hide ? sg.hide(g.x, g.z) : hyp(g.x - sg.x, g.z - sg.z) < 260) continue; } if (!g.n || (g.company.unit.status === 'gone' && !g.company.unit.routView && g.company.unit.id !== 'shimazu')) continue; const rv = g.company.unit.routView, x = rv ? g.routOrigin?.x ?? g.x : g.x, z = rv ? g.routOrigin?.z ?? g.z : g.z; sp.center.set(x, heightAt(x, z) + 3, z); sp.radius = rv ? 75 : 46; if (!vis()) continue; const d = Math.max(0, sp.center.distanceTo(e) - 14); let l = d < A[0] ? 0 : d < A[1] ? 1 : d < A[2] ? 2 : 3; if (sh === 0) l = Math.max(1, l); if (sh === 1) l = Math.max(2, l); if (sh === 2) l = 3; let G = own?.get(g.id); if (!G && T.spread !== false && !sg) { if (sh < 0 && d < 44 * bias / zf) next.push([d, g.id]); G = crowd(g.id); } branch=G&&l<3?"solo":"group";if (G && l < 3) solo(G, parts); else for (const p of parts) putH(p.t,reg(shadowLevel(p.t,minLODForScreen(p.t,l,x,sp.center.y,z,sp.radius,sh),x,sp.center.y,z,sp.radius),d),p.s,p.n); if (sh < 0) seen += g.n; }
    // 馬印持ちは武将から 3.3 m（世界では約 5 m）離れて立つので、その分だけ近いと見て段を選ぶ。粗い形へ替わる距離は、ほかの兵と同じ
    const bearer = (q, d, e) => { const id = q.s + 1, dd = Math.max(1.5, d - 5), w = fade(dd, 20 * Math.min(bias, 1.8) / zf); if (!w || BEAR.pole[q.b].n >= 32) return 0; const H = U.uRes.value.y, px = Math.max(0, H * cam.projectionMatrix.elements[5]) * 1.75 * TU.uScale.value[q.b] / (2 * dd), fp = px * Math.min(1, 1080 / Math.max(1, H)) * .76, b0 = T.hMid && BEAR.body.length === 6 ? pickBand(px, hPrev.get(id), T.hMidPreset, false, H, 3, denseHero ? 12 : 0) : 0, band = T.protectFaces ? Math.min(b0, fp >= 665 ? 0 : fp >= 355 ? 1 : fp >= 220 ? 2 : fp >= 145 ? 3 : 5) : b0, v = id + (w < 16 ? w / 32 : 0);
      hPrev.set(id, band); HS.add(id); skinZ = Math.min(skinZ, dd); for (const h of [BEAR.body[band] ?? BEAR.body[0], BEAR.pole[q.b]]) h.a.array[h.n++] = v; return w; };
    branch='commander';for (const q of T.leads) { sp.center.set(q.x || 0, heightAt(q.x || 0, q.z || 0) + 6, q.z || 0); sp.radius = 18; if (!fr.intersectsSphere(sp)) continue; const d = sp.center.distanceTo(e); const l = d < 60 * bias / zf ? 0 : d < 300 * bias / zf ? 1 : 2, h7 = HM[7], w = sh < 0 && T.hero && h7 && h7.n < 32 ? fade(d, 38 * Math.min(bias, 1.8) / zf) : 0; if (w) { skinZ = Math.min(skinZ, Math.hypot(q.x - e.x, sp.center.y - 3.5 - e.y, q.z - e.z)); const k = T.prepKit(q.who), v = q.s + (w < 16 ? w / 32 : 0); h7.a.array[h7.n++] = v; if (k) k.a.array[k.n++] = v; if (w === 16) FL.push([hyp(q.x - e.x, sp.center.y - 3.5 - e.y, q.z - e.z), q.s]); } if (w < 16) { const v = q.s + (w ? .5 + w / 32 : 0); put(q.t, l, v, 1); if (l < 2 && KIT) putM(LOW[q.who], v, 1); } const wb = sh < 0 && T.hero && BEAR ? bearer(q, d, e) : 0; if (wb < 16) put(q.b, l, q.s + 1 + (wb ? .5 + wb / 32 : 0), 1); }
    if (sh < 0) { next.sort((a, b) => a[0] - b[0]); NR.want = next.slice(0, 14).map((x) => x[1]); if (NR.want.length && !NR.at.size && !NR.pend) NR.cut = true;
      // 毛並み：画面での大きさの順に、上限の頭数まで。遠ざかるにつれて毛を短くし、消える所を見せない
      const RF = 15 * Math.min(bias, 1.6) / zf; FL.sort((a, b) => a[0] - b[0]); const N = Math.min(T.furMax, 8, FL.length), lim = Math.min(RF, FL[N]?.[0] ?? RF); let m = 0; for (let i = 0; i < 8; i++) { const c = FL[i], k = i < N && FUR.length && T.fur !== false ? 1 - THREE.MathUtils.smoothstep(c[0], lim * .80, lim) : 0; TU.uFurI.value[i].set(k > .02 ? c[1] : -1, k, 0, 0); if (k > .02) m++; } T.furN = m;
      if (FUR.length) { const K = TU.uFurK.value, [a, b] = FUR; a.n = b.n = 0; for (let s = K - 1; s >= 0; s--) for (let i = 0; i < m; i++) a.a.array[a.n++] = TU.uFurI.value[i].x + s / 64; for (let i = 0; i < m; i++) b.a.array[b.n++] = TU.uFurI.value[i].x; for (const u of FUR) { const g = u.m.geometry; g.setAttribute('iid', u.a); g._maxInstanceCount = undefined; g.instanceCount = u.n; u.a.needsUpdate = true; } } }
    for (const u of FUR) u.m.visible = sh < 0 && u.n > 0;
    for (const h of [...HM, ...extraH, ...NEAR.values()]) if (h) { h.m.visible = sh < 0 && h.n > 0; if (sh < 0) { const g = h.m.geometry; g.setAttribute('iid', h.a); g._maxInstanceCount = undefined; g.instanceCount = h.n; h.a.needsUpdate = true; } } T.heroN = HS.size; if (sh < 0) { eng.skinZ = Math.max(.4, skinZ - .5); U.uHada2.value.w = state.scale; }
    if (sh < 0) {for(const id of hPrev.keys())if(!HS.has(id))hPrev.delete(id);T.seen=seen;} for (const t of meshes) { const b = t.buf[view], g = t.m.geometry; t.m.visible = b.n > 0; g.setAttribute('iid', b.a); g._maxInstanceCount = undefined; g.instanceCount = b.n; if (b.hi > b.lo) sendPart(b.a, b.lo, b.hi); } };
  // ───── 技の時刻に合わせた火花・閃光・筒先の煙・矢 ─────
  const FN = 9000, quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]; T.uRun = { value: 0 };
  const FXVS = GLSL + `in float iid; uniform sampler2D tP0,tP1,tP2; uniform float uTime,uAct,uScale[10]; uniform vec3 uCam; uniform vec3 uHeroGun; float h1(float n){return fract(sin(n)*43758.5453);} vec4 A,B2,C2; int fid; vec3 fwd,rgt; bool load(){ gl_Position=vec4(0,0,-9,1); fid=int(iid); ivec2 q=ivec2(fid%${PW},fid/${PW}); A=texelFetch(tP0,q,0); B2=texelFetch(tP1,q,0); C2=texelFetch(tP2,q,0); fwd=vec3(sin(A.w),0,cos(A.w)); rgt=vec3(-cos(A.w),0,sin(A.w)); return B2.x>0.&&C2.z>.5; }\n`;
  const fxMesh = (P, extra, vs, fs, blending, o = {}) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1])); const a = new THREE.InstancedBufferAttribute(new Float32Array(FN), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iid', a); g.instanceCount = 0; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending, ...{ ...o, late: undefined }, uniforms: { ...U, ...TU, tDepth: eng.depthU, tVolT: eng.volU }, vertexShader: FXVS + vs, fragmentShader: GLSL + 'uniform sampler2D tDepth; uniform vec2 uRes,uNearFar; out vec4 o; void cutDepth(){ if(Z_GAP(texture(tDepth,gl_FragCoord.xy/uRes).r,gl_FragCoord.z)>0.) discard; }\n' + fs })); m.frustumCulled = false; (o.late ? eng.late : eng.fx).add(m); return { a, g, m }; };
  const MUZ = `bool gunClip(){ return all(greaterThan(abs(vec3(iid)-uHeroGun),vec3(.5)))&&(abs(C2.x-${F1(CL.teppo)})<.4||abs(C2.x-${F1(CL.zShot)})<.4||abs(C2.x-${F1(CL.nShot)})<.4||abs(C2.x-${F1(CL.uShot)})<.4||abs(C2.x-${F1(CL.vShot)})<.4); } vec3 muzzle(){ float S=uScale[1]; bool lo=abs(C2.x-${F1(CL.zShot)})<.4; vec2 q=lo?vec2(1.50,1.0):vec2(1.29,1.53); if(abs(C2.x-${F1(CL.nShot)})<.4) q=vec2(1.50,1.185); if(abs(C2.x-${F1(CL.uShot)})<.4) q=vec2(1.24,1.70); if(abs(C2.x-${F1(CL.vShot)})<.4) q=vec2(1.44,1.22); return A.xyz+(fwd*q.x+rgt*.07+vec3(0,q.y,0))*S; }\n`;
  const flash = fxMesh(quad, {}, 'out vec2 fu; out float fk; ' + MUZ + `void main(){ fu=position.xy; fk=0.; if(!load()||!gunClip())return; float t=C2.y-${F1(T_FIRE)}; if(t<0.||t>.11)return; fk=1.-t/.11; float S=uScale[1],s=h1(iid*.173); vec4 c=viewMatrix*vec4(muzzle(),1.); float z=(.55+.5*s)*S*(1.6-fk*.6)*max(1.,-c.z/420.); c.xy+=position.xy*z; gl_Position=projectionMatrix*c; }`, `in vec2 fu; in float fk; void main(){ cutDepth(); float r=length(fu),a=atan(fu.y,fu.x),s=pow(max(0.,1.-r),3.)+.5*pow(max(0.,1.-r),1.5)*pow(abs(cos(a*2.5+fk*3.)),14.); o=vec4(vec3(60.,24.,6.)*s*fk+vec3(30.)*pow(max(0.,1.-r*2.4),4.)*fk,1.); }`, THREE.AdditiveBlending);
  // 筒先から噴く白煙：前へ吹き出し、減速して膨らむ
  const PN = 7, puffP = [], puffK = []; for (let i = 0; i < PN; i++) for (let k = 0; k < 6; k++) { puffP.push(...quad.slice(k * 3, k * 3 + 3)); puffK.push(i / (PN - 1)); }
  const gsm = fxMesh(puffP, { pk: [puffK, 1] }, 'in float pk; out vec2 fu; out float fk,fs,vZ; ' + MUZ + `void main(){ fu=position.xy; fk=fs=vZ=0.; if(!load()||!gunClip())return; float t=C2.y-${F1(T_FIRE)}; if(t<0.)t+=9.; if(t>3.6||C2.y<${F1(T_FIRE)}&&t>2.4)return; float S=uScale[1]; fs=h1(iid*.31+pk*7.); float go=1.-exp(-t*(3.2+2.*fs)); vec3 p=muzzle()+(fwd*(.3+2.3*pk)*go+rgt*(fs-.5)*.9*go+vec3(0,(.25+.5*fs)*t*.45+(h1(fs*9.)-.5)*.4*go,0))*S+vec3(.5,0,.15)*t*t*.35; vec4 c=viewMatrix*vec4(p,1.); vZ=-c.z; float z=(.12+(.55+.5*fs)*(1.-exp(-t*2.1)))*S; c.xy+=position.xy*z; fk=smoothstep(0.,.05,t)*pow(1.-t/3.6,1.4)*.55*step(vZ,260.); gl_Position=projectionMatrix*c; }`, `in vec2 fu; in float fk,fs,vZ; uniform sampler3D uNoise; uniform vec3 uSunCol; uniform float uTime; void main(){ float r=length(fu),n=textureLod(uNoise,vec3(fu*.26+fs*7.,fs*3.+uTime*.05),0.).r,m=textureLod(uNoise,vec3(fu*.7+fs*3.,uTime*.09),0.).b,a=smoothstep(1.,.1,r+(n-.5)*1.3+(m-.5)*.6)*smoothstep(1.,.36,r+max(0.,m-.45)*.5)*fk; float d=texture(tDepth,gl_FragCoord.xy/uRes).r,z=Z_LIN(d,uNearFar); a*=clamp((z-vZ)/.8,0.,1.); if(a<.004)discard; float l=.55+.45*fu.y; vec3 c=(uSunCol*.11*l+vec3(.9,1.05,1.25)*.42)*vec3(.92,.90,.87)*(.62+.6*n); o=vec4(c*a,a); }`, THREE.CustomBlending, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  // 刃と柄がぶつかる瞬間の火花。[殺陣, 時刻, 高さ, 相手までの割合]
  const EV = [[0, 1.12, 1.52, .55], [0, 2.92, 1.12, .28], [1, .64, 1.45, .60], [1, 2.98, 1.35, .7], [2, 1.0, 1.02, .5], [2, 1.34, .92, .5], [2, 2.56, 1.08, .5], [2, 3.97, .98, .5], [3, 2.62, 1.05, .55], [3, 2.98, 1.35, .6], [4, .68, 1.35, .5], [5, 1.55, 1.2, .45], [6, 1.27, 1.55, .85], [7, 1.17, .92, .46], [7, 1.90, .92, .955], [8, 1.04, 1.70, .30], [8, 1.70, 1.72, .62], [8, 2.12, 1.55, .5], [8, 3.02, 1.62, .55], [8, 3.91, 1.20, 1.42]];
  const SN = 14, spP = [], spK = [], rs = rand(5); for (let i = 0; i < SN; i++) { const k = [rs(), rs(), rs()]; for (let q = 0; q < 6; q++) { spP.push(...quad.slice(q * 3, q * 3 + 3)); spK.push(...k); } }
  const spark = fxMesh(spP, { sk: [spK, 3] }, `in vec3 sk; out vec2 fu; out float fk; const vec4 EV[${EV.length}]=vec4[${EV.length}](${EV.map((e) => `vec4(${F1(CL[DUETS[e[0]][0] + 'A'])},${F1(e[1])},${F1(e[2])},${F1(e[3] * DUETS[e[0]][1])})`).join(',')}); void main(){ fu=position.xy; fk=0.; if(!load())return; for(int i=0;i<${EV.length};i++){ vec4 e=EV[i]; float t=C2.y-e.y; if(abs(C2.x-e.x)>.4||t<0.||t>.42)continue; float S=uScale[0]; vec3 v=vec3(sk.x-.5,sk.y*.9-.15,sk.z-.5)*(5.+5.*h1(sk.x*77.)); vec3 p=A.xyz+(fwd*e.w+vec3(0,e.z,0))*S+v*t*(1.-t*.6)-vec3(0,4.9*t*t,0); vec4 c=viewMatrix*vec4(p,1.),d=viewMatrix*vec4(p-(v-vec3(0,9.8*t,0))*.022,1.); vec2 dir=c.xy-d.xy; dir=length(dir)>1e-4?normalize(dir):vec2(1,0); float w=max(.007,-c.z*.0011); c.xy=mix(d.xy,c.xy,position.x*.5+.5)+vec2(-dir.y,dir.x)*position.y*w; fk=pow(1.-t/.42,1.5)*(.4+.6*sk.z); gl_Position=projectionMatrix*c; } }`, `in vec2 fu; in float fk; void main(){ cutDepth(); o=vec4(vec3(30.,13.,3.5)*fk*(1.-abs(fu.y)),1.); }`, THREE.AdditiveBlending);
  // 矢：離れの瞬間から放物線で飛ぶ
  // 線の半幅 hw(m) と画素の幅 px から、画素を覆う割合を解析的に求める。TAA とピントの後に重ねるので、薄まらず、ちらつかない
  const AN = 8, VL = { value: 0 }, aP = [], aK = []; for (let i = 0; i < AN; i++) for (let k = 0; k < 6; k++) { aP.push(...quad.slice(k * 3, k * 3 + 3)); aK.push(i); } // ak≧1 は続けて射た分。T.volley が 1 の時だけ出す
  const arrow = fxMesh(aP, { ak: [aK, 1] }, `in float ak; uniform float uVolley; out vec2 fu; out float px,vZ; void main(){ fu=vec2(0.); px=1.; vZ=0.; if(!load()||abs(C2.x-${F1(CL.yumi)})>.4)return; if(ak>.5&&uVolley<.5)return; float t=mod(C2.y-${F1(T_LOOSE)}+ak*.75+step(.5,ak)*.7*h1(iid*.53+ak),6.); if(t>2.7)return; float S=uScale[2],s=h1(iid*.37+ak*1.7),el=.20+.22*h1(iid*.91+ak*2.3); vec3 v=normalize(fwd*cos(el)+vec3(0,sin(el),0)+rgt*(s-.5)*.10)*(34.+8.*s),p=A.xyz+(fwd*.8+vec3(0,1.42,0))*S+v*t-vec3(0,4.9*t*t,0),d=normalize(v-vec3(0,9.8*t,0));
    float a=mix(-min(.55,t*30.),.90,position.x*.5+.5); vec3 c=(viewMatrix*vec4(p+d*a*S,1.)).xyz,dv=mat3(viewMatrix)*d,sd=cross(dv,normalize(c)); float l=length(sd); sd=l>1e-3?sd/l:vec3(1,0,0); vZ=-c.z; px=max(1e-4,vZ*2./(projectionMatrix[1][1]*uPxH)); float w=.032*S+px; fu=vec2(a,position.y*w/S); px/=S; c+=sd*position.y*w; gl_Position=projectionMatrix*vec4(c,1.); }`.replace('out vec2 fu;', 'uniform vec2 uRes; out vec2 fu;').replace('uPxH', 'uRes.y'),
    `in vec2 fu; in float px,vZ; uniform sampler2D tVolT; uniform vec3 uSunCol; float cover(float hw){ return clamp((min(hw,fu.y+px*.5)-max(-hw,fu.y-px*.5))/px,0.,1.); } void main(){ cutDepth(); float a=fu.x,k=1.; vec3 c=vec3(.30,.21,.11); float hw=.0042;
      if(a<0.){ k=.30*(1.+a/.55); c=vec3(.34,.29,.22); hw=.010; } else if(a>.82) { c=vec3(.16,.16,.17); hw=mix(.0085,.0008,(a-.82)/.08); }
      float al=cover(hw); if(a>.035&&a<.185){ float f=cover(.026*smoothstep(.035,.060,a)*(1.-.55*smoothstep(.08,.185,a))); c=mix(mix(vec3(.46,.42,.35),vec3(.13,.09,.06),smoothstep(.075,.085,a)*smoothstep(.120,.110,a)+.8*smoothstep(.150,.158,a)),c,min(1.,al)*.6); al=max(al,f*.85); }
      float z=texture(tDepth,gl_FragCoord.xy/uRes).r; z=Z_LIN(z,uNearFar); float T=pow(clamp(texture(tVolT,gl_FragCoord.xy/uRes).a,.001,1.),clamp(vZ/max(z,1.),0.,1.));
      al=pow(al,.62)*k*T; if(al<.004) discard; o=vec4(c*(uSunCol*.10+vec3(.34,.37,.42))*al,al); }`, THREE.CustomBlending, { late: true, side: THREE.DoubleSide, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  T.muzzle = makeMuzzle({ eng, U, GLSL, heightAt, gunU: TU.uHeroGun });
  const plumes = T.plumes = makePlumes({ eng, U, GLSL, heightAt, state, CL, agents: () => T.agents }); let plumeT = 0;
  // 本編：カメラの近く（26m 以内）で放たれた弾は、作り込んだ発砲で描く。一度に二発まで
  const near = [T.muzzle, makeMuzzle({ eng, U, GLSL, heightAt, gunU: TU.uHeroGun, slot: 1 })], shots = [null, null], NL = 3.3; let nearT = 0;
  function nearShots(cam) {
    const t = SHARED.uAnim.value, dt = Math.max(0, Math.min(.1, t - nearT)); nearT = t; const S = state.scale, e = cam.position; if (T.spread === false || T.agents.stage) { for (let i = 0; i < 2; i++) if (shots[i]) { shots[i] = null; near[i].set(null); } if (T.spread === false || (T.agents.stage && !T.duo)) near[1].set(null); return; }
    for (let i = 0; i < 2; i++) { const s = shots[i]; if (!s) continue; s.tau += dt; if (s.tau > NL || hyp(s.a.x - e.x, s.a.z - e.z) > 60) { shots[i] = null; near[i].set(null); } else { near[i].set(s.a, s.tau, S, s.up, NL); near[i].dim = .36; } }
    if (!T.agents.count || (shots[0] && shots[1]) || Math.abs(e.y - heightAt(e.x, e.z)) > 14) return; const fx = cam.matrixWorld.elements[8], fz = cam.matrixWorld.elements[10]; let b = null, bd = 26;
    for (const a of T.agents.all()) { if (a.type !== 1 || (a.clip !== CL.teppo && a.clip !== CL.zShot) || a.ct < T_FIRE - .13 || a.ct > T_FIRE + .02 || a.ex < .9 || a.veil) continue; const x = a.x - e.x, z = a.z - e.z, d = hyp(x, z); if (d < 1.6 || d > bd || -(x * fx + z * fz) < d * .55 || shots.some((s) => s && s.a.id === a.id)) continue; bd = d; b = a; }
    if (b) { const i = shots[0] ? 1 : 0; shots[i] = { a: { id: b.id, x: b.x, z: b.z, yaw: b.yaw }, tau: b.ct - T_FIRE, up: b.clip === CL.zShot ? 1.0 : 1.53 }; near[i].set(shots[i].a, shots[i].tau, S, shots[i].up, NL); near[i].dim = .36; } T.nearShots = shots; }
  arrow.m.material.uniforms.uVolley = T.volley = VL; T.muzzle2 = near[1]; T.flash = (cam) => { if (!T.duo) near[0].dim = 1; { const t = SHARED.uAnim.value, dt = t - plumeT; plumeT = t; near[0].puff = near[1].puff = T.oldPuff ? 1 : 0; if (T.oldPuff || dt < 0 || dt > 2) plumes.clear(); if (!T.oldPuff) plumes.step(Math.max(0, Math.min(.2, dt)), cam); } nearShots(cam); T.muzzle.light(cam); near[1].light(cam); const L = { 1: [flash, gsm], 2: [arrow] }, n = [0, 0, 0], e = cam.position; for (const c of cohorts) { const k = c.g.id * 4, sg = T.agents.stage?.ids.has(c.g.id), on = sg || (!T.agents.stage && (fight[k] > .3 || fight[k + 1] > .3)); if (!on) continue; const d = sg ? 0 : hyp(c.g.x - e.x, c.g.z - e.z); if (d > (T.flashFar ?? 1500)) continue; for (const p of c.parts) { if (p.t === 1) for (let i = 0; i < p.n && n[0] < FN; i++) flash.a.array[n[0]++] = p.s + i; if (p.t === 2 && d < 500) for (let i = 0; i < p.n && n[1] < FN; i++) arrow.a.array[n[1]++] = p.s + i; if (d < 160 && (p.t < 3 || p.t === 5)) for (let i = 0; i < p.n && n[2] < FN; i++) spark.a.array[n[2]++] = p.s + i; } }
    let ng = 0; for (let i = 0; i < n[0]; i++) { const id = flash.a.array[i]; if (!plumes.ids.has(id)) gsm.a.array[ng++] = id; } for (const [f, c] of [[flash, n[0]], [gsm, ng], [arrow, n[1]], [spark, n[2]]]) { f.g.instanceCount = c; f.g._maxInstanceCount = undefined; f.a.needsUpdate = true; } arrow.m.visible = n[1] > 0; };
  // 硝煙：上から見た密度の地図に焼き、体積霧の中で光らせる。狼煙と出たばかりの煙だけは板で描く
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(N).fill(-1e9), 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(N).map(() => Math.random()), 1)); g.setAttribute('aBig', new THREE.BufferAttribute(new Float32Array(N), 1));
  const su = { uNow: { value: 0 }, uPx: { value: 800 }, tDepth: eng.depthU, uThin: { value: new THREE.Vector4(0, 0, 1, 0) } }, SM = `in float aBirth,aSeed,aBig; uniform float uNow; uniform vec4 uThin; out float vA; out float vS; float age,k,nr,big,sz; vec3 smokeAt(){ age=uNow-aBirth; nr=step(1.9,aBig); big=aBig*(1.-nr); float life=mix(200.+big*300.,480.,nr); k=clamp(age/life,0.,1.); vec3 pS=vec3(sin(aSeed*40.)*k*28.+k*34.,k*(17.+big*40.),cos(aSeed*31.)*k*28.+k*9.); vec3 pN=vec3(k*k*90.+sin(aSeed*40.+age*.05)*(1.+k*8.),age*1.2,k*k*25.+cos(aSeed*31.)*(1.+k*6.)); sz=mix(5.+(26.+big*50.)*sqrt(k),5.+26.*k,nr); vA=(age<0.||age>life)?0.:mix((1.-k)*(1.-k*.4)*(.42+big*.3),pow(1.-k,1.5)*.6,nr)*min(1.,age/3.+.15); vS=aSeed; vec3 q=mix(pS,pN,nr); vA*=1.-uThin.w*smoothstep(uThin.z,uThin.z*.45,distance(position.xz+q.xz,uThin.xy)); return q; }\n`;
  const splat = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: su, defines: { MX: W.TU.uDemInfo.value.z.toFixed(2), MZ: W.TU.uDemInfo.value.w.toFixed(2) }, vertexShader: SM + `out vec2 vh; void main(){ vec3 q=smokeAt(); vec3 p=position+q; vh=vec2(q.y+3.,2.+sz*.26); if(nr>.5)vA=0.; gl_Position=vA<=.001?vec4(9,9,9,1):vec4(p.x/MX*2.,p.z/MZ*2.,0.,1.); gl_PointSize=min(64.,sz*2.4/(MX/2048.)); }`, fragmentShader: `in float vA; in vec2 vh; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=exp(-dot(q,q)*3.2)*smoothstep(1.,.6,length(q))*vA; o=vec4(d,d*vh.x,d*vh.y,0.); }` })); splat.frustumCulled = false; eng.splat.add(splat);
  const DN = 5000, dg = new THREE.BufferGeometry(), da = new THREE.BufferAttribute(new Float32Array(DN * 3), 3).setUsage(THREE.DynamicDrawUsage); dg.setAttribute('position', da); const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, defines: splat.material.defines, vertexShader: `out float vA; void main(){ vA=position.y; gl_Position=vec4(position.x/MX*2.,position.z/MZ*2.,0.,1.); gl_PointSize=9.; }`, fragmentShader: `in float vA; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; o=vec4(0.,0.,0.,exp(-dot(q,q)*2.5)*vA); }` })); dust.frustumCulled = false; eng.splat.add(dust);
  // 組の土煙。戦況は 2 秒ごとにしか進まないので、濃さは約 1 秒かけて追わせ、位置は刻みの間を補う（刻みのたびに、もやの明るさが一段で変わらないように）
  let dk = new Float32Array(0); T.dust = (dry, dt) => { let n = 0; const a = T.alpha ?? 1, f = eng.fresh || dk.length !== cohorts.length ? 1 : 1 - Math.exp(-dt * 1.1); if (dk.length !== cohorts.length) dk = new Float32Array(cohorts.length); for (let i = 0; i < cohorts.length; i++) { const g = cohorts[i].g, k = dk[i] += ((g.n ? Math.min(1, hyp(g.x - g.px, g.z - g.pz) / 3) * (g.role === 'kiba' ? 1.8 : 1) + fight[g.id * 4] * .8 : 0) - dk[i]) * f, h = Math.min(k * dry, (k * dry - .03) * 2.5); if (h <= .004 || n >= DN) continue; da.setXYZ(n++, g.px + (g.x - g.px) * a, h * .6, g.pz + (g.z - g.pz) * a); } if (T.agents?.stage) { for (const a of T.agents.stage.cast) if (n < DN && a.ex > .5 && a.sv > 1.5) da.setXYZ(n++, a.x, (a.type >= 4 && a.type !== 5 ? .26 : .08) * dry, a.z); } else if (T.agents?.count) for (const a of T.agents.all()) if (n < DN && a.ex > .1 && a.sv > 2.2 && a.G) da.setXYZ(n++, a.x, (a.type === 4 ? .15 : .030) * dry * a.ex * Math.min(1, (a.sv - 2.2) / 1.6), a.z); if (T.extraDust || T.agents?.puffs.length) for (const q of [...T.extraDust ?? [], ...T.agents?.stage ? [] : T.agents?.puffs ?? []]) if (n < DN) da.setXYZ(n++, q.x, q.k * Math.min(1, q.t * 8) * (1 - q.t / q.life) * dry, q.z); dg.setDrawRange(0, n); da.needsUpdate = true; };
  const spr = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, ...su }, vertexShader: 'precision highp float;' + SM + `uniform float uPx; out float vZ; void main(){ vec3 q=smokeAt(); vec4 mv=viewMatrix*vec4(position+q,1.); vZ=-mv.z; if(nr<.5) vA*=.6*(1.-smoothstep(8.,45.,age)); gl_Position=vA<=.004?vec4(9,9,9,1):projectionMatrix*mv; gl_PointSize=min(700.,sz*(nr>.5?1.1:.8)*uPx/vZ); }`, fragmentShader: GLSL + `in float vA,vS,vZ; uniform sampler2D tDepth; uniform sampler3D uNoise; uniform vec2 uRes,uNearFar; uniform vec3 uSunCol,uSunDir; uniform mat4 viewMatrix_; uniform float uTime; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float r=length(q); float n=textureLod(uNoise,vec3(q*.30+vS*7.,vS*3.+uTime*.03),0.).r,m=textureLod(uNoise,vec3(q*.8+vS*3.,uTime*.05),0.).b; float a=smoothstep(1.,.15,r+(n-.5)*1.3+(m-.5)*.5)*smoothstep(1.,.36,r+max(0.,m-.45)*.5)*vA; float d=texture(tDepth,gl_FragCoord.xy/uRes).r,z=Z_LIN(d,uNearFar); a*=clamp((z-vZ)/4.,0.,1.); if(a<.004)discard; float l=.5+.5*dot(normalize(vec3(q*.8,.6)),normalize(vec3(.5,.7,.3))); vec3 c=(uSunCol*.095*l+vec3(.9,1.05,1.25)*.42)*vec3(.92,.90,.87)*(.62+.6*n); o=vec4(c*a,a); }`.replace('uniform mat4 viewMatrix_;', '') })); spr.frustumCulled = false; eng.fx.add(spr);
  T.smoke = { g, thin: su.uThin.value, m: { uniforms: su }, i: 0, dirty: false }; T.U = TU; return T; }
