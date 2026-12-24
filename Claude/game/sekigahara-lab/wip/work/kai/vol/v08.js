// 巻8 最適化とエンジンの仕組み。転送量・フレーム時間・読み戻しの待ちは、その場で計って描く。
const SPOT = [-2511, -219];
const C = { in: '#6fd3ff', hot: '#ffae42', off: '#8d8a82', fg: '#f4f1ea', bg: 'rgba(8,10,13,.76)', seg: ['#ff5b45', '#5fd06a', '#5b8cff', '#ffd84d'] };
let SF = { x: 40, y: 118, w: 1180, h: 400, r: 1220 }; // 図を置いてよい範囲。描くたびに土台から取り直す
const box = (x, y, w, h) => Object.assign([x, y, w, h], { x, y, w, h });
const ease = (k) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const txt = (g, s, x, y, o = {}) => { g.font = `${o.b ? 700 : 500} ${o.s ?? 14}px ${o.mono ? 'ui-monospace,Consolas,monospace' : '"Noto Sans JP","Yu Gothic UI",sans-serif'}`; g.textAlign = o.a ?? 'left'; g.textBaseline = 'middle'; if (!o.plain) { g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(s, x, y); } g.fillStyle = o.c ?? C.fg; g.fillText(s, x, y); };
const T = (g, s, x, y, o) => txt(g, s, x, y, { plain: 1, ...o });
const panel = (g, x, y, w, h, c = C.bg) => { g.fillStyle = c; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 8) : g.rect(x, y, w, h); g.fill(); };
const line = (g, x0, y0, x1, y1, c, w = 1.5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const fmt = (n) => Math.round(n).toLocaleString('en-US'), MB = (b) => (b / 1e6).toFixed(1), KiB = (b) => (b / 1024).toFixed(0);
const hhmm = (t) => `${Math.floor(t / 3600)}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`;

// 配布する site/ の実測（2026-12-24、commit a8b3d4f659 の写し。1 MB = 10^6 バイト）
const FILES = [
  ['戦況の記録', 32015740, '33本・15分おき・base64(gzip)', '#6fd3ff'], ['地表マップ 4枚', 10979182, '4020×2571 の色・マスク・畦・川', '#7ec97a'], ['顔の絵', 10105871, 'JPEG 52枚（札と図鑑）', '#d9a066'],
  ['地面の質感', 1814048, '1024² の JPEG 1枚', '#a9c46c'], ['冒頭の曲', 1483921, 'MP3', '#c58be0'], ['プログラム', 1428264, 'JavaScript 28本', '#ffa53d'], ['頭と手', 1333640, 'head.bin + hands.bin', '#e88f7a'],
  ['標高', 765021, '670×428 の DEM', '#8fb39a'], ['札の地図', 547901, 'WebP', '#b8a98a'], ['木の色分け', 331754, '4020×2571・4色 PNG', '#5fa36a'], ['CSS・HTML ほか', 203797, '7本', '#9aa3ad'],
], TOTAL = 61009139, NFILES = 128;

// 弓組がまとまって射ている所。いまの戦況から探し、敵の方を前にして返す
const bowSpot = (kit) => { const S = kit.sim(), side = (c) => (c.company.unit.group ?? c.company.unit).side, on = S.cohorts.filter((c) => c.n), F = (kit.troops.firing?.() ?? []).filter((c) => c.role === 'yumi'); let best = null; for (const c of F) { let e = null, d = 1e9, n = 0; for (const q of on) { const r = Math.hypot(q.x - c.x, q.z - c.z); if (side(q) !== side(c)) { if (r < d) { d = r; e = q; } } else if (q.role === 'yumi' && r < 45) n++; } if (!e || d > 160) continue; const k = n * 3 - Math.abs(d - 60) * .08; if (!best || k > best.k) best = { k, x: c.x, z: c.z, yaw: Math.atan2(e.x - c.x, e.z - c.z) }; } return best ?? { x: SPOT[0], z: SPOT[1], yaw: 0 }; };

export default {
  id: 8, title: '最適化とエンジンの仕組み', lead: '17万人を動かす工夫は、計算を速くすることより、仕事を減らすことにある。',
  chapters: [
    {
      id: '8-1', title: 'CPU は隊を、GPU は人を',
      question: '17万人ぶんの状態を、毎フレームどう GPU へ渡す？',
      answer: '渡さない。CPU が送るのは隊の状態と「描く番号」だけで、一人ひとりは GPU が自分で決める。',
      scene: { t: 10.3334, at: SPOT, cam: [60, 260, 420], look: [0, 0, 0], fov: 38, play: true, rate: 20, weather: null },
      beats: [
        { lead: 'この全員に、位置と向きと動きがある', text: '描画対象の兵の総数。一人の姿勢は RGBA32F 3テクセル、48バイトを持つ。素直に CPU で計算して送れば、全員分を毎フレーム転送することになる。', sec: 8, cam: [30, 200, 330], look: [0, 0, 0], ease: 'inout', big: ['@men', '人'] },
        { lead: 'CPU が知っているのは、この点だけ', text: '橙の点が「組」。CPU の戦況計算は組の位置・向き・人数・結束だけを2秒刻みで進める。隊列のどこに誰が立つかは、番号から GPU が求める。', sec: 11, cam: [0, 120, 220], look: [0, 0, 0], ease: 'inout', draw: 'cohorts' },
        { lead: '組の行を1つ読み、自分の番号を足す', text: '左の小窓は、いま送っている組の状態テクスチャ。1組は3テクセル。姿勢パスは、番号と組の状態と前フレームの自分から、右の姿勢テクスチャを1人1テクセルで書く。', sec: 13, cam: [-6, 24, 70], look: [0, 0, 0], ease: 'inout', draw: 'cpuGpu' },
        { lead: 'いま、毎フレーム送っている量', text: 'WebGL の転送命令を横取りして数えた実測。大半は LOD とカリングで選んだ「描く番号」の並びで、組の状態は 204 KiB。点線は、全員の姿勢を送った場合の計算値。', sec: 13, cam: [-20, 60, 130], look: [0, 0, 0], ease: 'inout', draw: 'upload' },
        { lead: '引くほど、送る番号が増える', text: '同じ計測のまま上空へ引く。画面に入る塊が増え、番号の並びが伸びる。ここが、この方式に残った CPU 側の費用。', sec: 11, cam: [200, 1300, 2300], look: [0, 0, 0], ease: 'inout', draw: 'upload' },
      ],
      numbers: [['組の状態', '1組 3テクセル（48 B）', 'main.js updateCohortMap()'], ['兵の姿勢', '512×N RGBA32F × 3枚 × 2フレーム', 'troops.js mkPose()'], ['戦況の刻み', '2 秒', 'battle.js SIM_DT'], ['インスタンス属性', 'iid（float 1個）だけ', 'troops.js T.lod']],
      code: { file: 'main.js', title: '1組ぶんの転送内容', text: `data[i]=g.px; data[i+1]=g.pz; data[i+2]=g.x; data[i+3]=g.z;         // 前と今の位置
data[i+4]=g.prevRankYaw; data[i+5]=g.prevYaw??g.yaw; data[i+6]=g.yaw;
data[i+7]=u.status==='gone' && … ? 0 : g.n/g.cap;                       // 残っている割合
…
data[i+9]=g.cohesion; data[i+10]=g.rankYaw;
…
tex.needsUpdate=true; uploadedSim=SIM; uploadedTick=SIM.t; …` },
      refs: [],
      limits: '木と兵の番号は、視点ごと（画面＋影の段）に CPU で詰め直している。compute shader と間接描画があれば GPU 側で済む仕事で、WebGL2 の制約が一番はっきり出ている所。',
    },
    {
      id: '8-2', title: '止まらないために、先に翻訳する',
      question: '初めて映った瞬間に、なぜ画が止まる？',
      answer: 'シェーダーの翻訳とリンクを、描画命令が待つから。始まる前に全部を並列で翻訳しておく。',
      scene: { t: 10.3334, at: SPOT, cam: [10, 5, 30], look: [0, 1.4, 0], fov: 38, play: true, rate: 1.4, weather: null },
      beats: [
        { lead: '上の棒が、1コマごとの時間', text: 'requestAnimationFrame の間隔をそのまま描いている。低くそろえば滑らか、突き出せば引っかかり。画はずっと動かし続ける。', sec: 7, cam: [4, 4.5, 27], look: [0, 1.4, 0], ease: 'inout', draw: 'frames' },
        { lead: '初めてのシェーダーを、いきなり使う', text: 'ライティングのシェーダーの定数を1つ変え、ブラウザーの控えに無い版を作って、すぐ描く。翻訳が終わるまで、次の命令は進めない。', sec: 11, cam: [-3, 4, 25], look: [0, 1.4, 0], ease: 'inout', draw: 'frames', anim: 'coldSync' },
        { lead: '同じ物を、裏で翻訳してから使う', text: '条件は同じで、違うのは compileAsync を先に呼ぶことだけ。KHR_parallel_shader_compile で終わりを確かめてから描くので、棒の突き出し方が変わる。', sec: 11, cam: [-10, 4.2, 26], look: [0, 1.4, 0], ease: 'inout', draw: 'frames', anim: 'coldAsync' },
        { lead: '本編では、起動時にまとめて済ませる', text: 'まだ映っていない兵・木・半透明・影用の版まで、実際の描画先を設定した上で compileAsync へ渡す。描画先の形式が違うと、別の版として翻訳し直されるため。', sec: 9, cam: [-16, 6, 32], look: [0, 1.4, 0], ease: 'inout', draw: 'programs' },
      ],
      numbers: [['翻訳する対象', '本描画＋影＋全パス', 'engine.js warm()'], ['いまの版の数', '画面に表示（実測）', 'renderer.info.programs']],
      code: { file: 'engine.js', title: 'warm()：描画先ごとに先に翻訳する', text: `const go = (rt, sc) => { r.setRenderTarget(rt); jobs.push(r.compileAsync(sc, this.camera).catch(() => {})); };
go(this.b.gb, this.scene); go(this.b.hdr, this.fx); go(this.b.hdr, this.late);
const swap = []; this.scene.traverse((m) => { const s = m.isMesh && m.material.userData?.shadow;
  if (s) { swap.push([m, m.material]); m.material = s; } });
go(this.shRT[0], this.scene); for (const [m, x] of swap) m.material = x;
for (const k in this.p) go(k === 'final' ? null : this.b.hdr, this.p[k].scene);
r.setRenderTarget(keep); return Promise.all(jobs);` },
      refs: [],
      limits: '翻訳の時間そのものは減らない。起動直後は裏で翻訳が続き、画質を変えた時は define が変わるので、変わったパスの翻訳がその場でもう一度走る。',
    },
    {
      id: '8-3', title: '待たずに、GPU から受け取る',
      question: 'GPU しか知らない兵の位置を、CPU はどう読む？',
      answer: 'PBO へ写す命令だけ出し、fence が通るまで何フレームでも描画を続ける。届いてから読む。',
      scene: { t: 10.3334, at: SPOT, cam: [4, 3, 18], look: [0, 1.4, 0], fov: 38, play: true, rate: 1.2, weather: null },
      beats: [
        { lead: '近くの兵だけ、居場所を教えてもらう', text: '兵の位置は GPU の姿勢テクスチャにしかない。近景で一人ずつ LOD を選ぶには CPU も位置が要る。そこで、近い組の行だけを読み戻す。', sec: 9, cam: [0, 2.8, 15], look: [0, 1.4, 0], ease: 'inout', draw: 'readRows' },
        { lead: 'その場で読むと、GPU を待つ', text: '姿勢テクスチャの1行を readPixels で直接読んだ時の、CPU の待ち時間を棒で出している。GPU に溜まった仕事が終わるまで、JavaScript が止まる。', sec: 10, cam: [-4, 3, 16], look: [0, 1.4, 0], ease: 'inout', knobs: ['syncRead'], draw: 'readBars', anim: 'readSync' },
        { lead: '頼んでおいて、後で受け取る', text: '同じ1行を PBO へ写し、fenceSync を置く。毎フレーム clientWaitSync を待ち時間 0 で呼び、通っていれば getBufferSubData で取り出す。違うのは読み方だけ。', sec: 11, cam: [-8, 3.2, 17], look: [0, 1.4, 0], ease: 'inout', knobs: ['syncRead'], draw: 'readBars', anim: 'readAsync' },
        { lead: '一つの依頼が、数フレームをまたぐ', text: '横軸はいまの時刻。橙の弧が、依頼から受け取りまで。この間に兵は少し動くが、LOD を選ぶだけなら、数フレーム前の位置で足りる。', sec: 11, cam: [-12, 4, 20], look: [0, 1.4, 0], ease: 'inout', draw: 'readTimeline', anim: 'readAsync' },
      ],
      numbers: [['対象', '近い順に最大14組', 'troops.js T.lod（next.slice(0, 14)）'], ['読む幅', '512 テクセル × 必要な行 × 2枚', 'troops.js nearRead()'], ['同時の依頼', '1件（前の分が届くまで次を出さない）', 'troops.js NR.pend']],
      code: { file: 'troops.js', title: 'nearRead()：依頼と受け取り', text: `gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ);
gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
for (const [y, k] of rows) gl.readPixels(0, y, PW, 1, gl.RGBA, gl.FLOAT, k * w);
…
const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
NR.pend = { buf, f, n, ids, src: cohorts };
// 次のフレーム以降
if (NR.pend && (… || gl.clientWaitSync(NR.pend.f, 0, 0) !== gl.TIMEOUT_EXPIRED)) take();` },
      refs: [],
      limits: 'カメラを切り替えた直後は、まだ位置が届いていない。その数コマは組ごとの粗い LOD で描き始める。',
    },
    {
      id: '8-4', title: '描かない物を、早く決める',
      question: '45万本の森を、どうやって毎フレーム諦める？',
      answer: '160m の塊ごとに視錐で捨て、残った板は「奥へ下げるだけ」と宣言して early-z を生かす。',
      scene: { t: 10.3334, at: [-2511, 300], cam: [0, 180, 700], look: [0, 40, -900], fov: 38, play: true, rate: 4, weather: null },
      beats: [
        { lead: '画面に入る森は、ほんの一部', text: '木は 160m 四方の塊に、種類ごとに分けて並べてある。塊の境界球と視錐の判定だけで、数百本をまとめて残すか捨てるかが決まる。', sec: 9, cam: [0, 160, 600], look: [0, 40, -900], ease: 'inout' },
        { lead: 'カメラを止めて、外から見る', text: '判定に使うカメラだけを今の位置に凍らせ、見る側のカメラを上げる。水色が描いた塊、灰色が捨てた塊。右上は、その数と木の本数。', sec: 14, cam: [500, 2600, 3600], look: [0, 0, -1200], ease: 'inout', draw: 'chunkCount', ghost: { cascades: false }, anim: 'chunks' },
        { lead: '遠い木は、一枚の板', text: '板の画素ごとに、焼いておいた奥行きを戻して立体に見せる。しかし gl_FragDepth を書くと、GPU は描く前に隠れた画素を捨てられなくなる。', sec: 10, cam: [0, 120, 500], look: [0, 60, -700], ease: 'inout' },
        { lead: '「奥へしか動かさない」と約束する', text: '頂点を一番手前の深さへ寄せ、EXT_conservative_depth の depth_greater を宣言する。約束がある版と無い版を切り替えて、G-buffer の時間を比べてみてください。', sec: 13, cam: [30, 90, 380], look: [0, 60, -700], ease: 'inout', knobs: ['conservative'], draw: 'gbTime', anim: 'conservativeFlip' },
      ],
      numbers: [['塊', '160 m 四方 × 樹種4', 'world.js buildTrees() CS'], ['近い木の境', '62 + 34 × bias (m)', 'world.js W.lod'], ['影の段 0・1', '6 km より遠い塊は描かない', 'world.js W.lod']],
      code: { file: 'trees.js', title: '板の深度：手前に置いて、奥へ下げる', text: `#ifdef DEPTH_GE
layout(depth_greater) out float gl_FragDepth;
#endif
void impDepth(float d){ float z=ivz+d;
  gl_FragDepth=clamp(.5+.5*(ip.x*z+ip.y)/(ip.z*z+1.+ip.z),0.,1.); }
// 頂点側：板を、木の半径 ip.w だけ手前の深さで立てる
{ float z=ivz+ip.w,W=ip.z*z+1.+ip.z;
  if(W>.01) gl_Position.z=max(-1.,(ip.x*z+ip.y)/W)*gl_Position.w; }` },
      refs: [],
      limits: '遮蔽カリングは無い。山の裏の森も、視錐に入っていれば頂点までは処理する。拡張が無い機械では depth_greater を外した版で動き、画は同じで遅くなる。',
    },
    {
      id: '8-5', title: '矢は、時刻だけで飛んでいる',
      question: '何千本もの矢の位置を、どこに覚えておく？',
      answer: 'どこにも覚えない。射手の姿勢にある「技の時刻」から、頂点シェーダーが毎回その場で求める。',
      scene: { t: 10.3334, at: bowSpot, rel: true, cam: [-9, 3.6, -13], look: [3, 5, 24], fov: 42, play: true, rate: 1, weather: null },
      beats: [
        { lead: '飛ぶ矢に、一本ずつの記録はない', text: 'パーティクルの配列も、更新のループも持たない。弓を使う兵の番号だけを渡し、姿勢テクスチャの「技の番号」と「技の時刻」を頂点シェーダーが読む。', sec: 9, cam: [-7, 3.2, -10], look: [3, 5.5, 24], ease: 'inout', legend: [['飛んでいる矢（見やすく着色）', 'hot']] },
        { lead: '時刻を動かせば、矢が前後に動く', text: '矢の時刻だけを、ツマミの値で上書きした。0 秒が離れ、2.7 秒で消える。戦いは止めずに、矢だけを時間の中で往復させている。', sec: 14, cam: [-15, 6, 4], look: [5, 7, 26], ease: 'inout', knobs: ['arrowT'], sweep: { knob: 'arrowT', from: 0, to: 2.6 }, draw: 'arrowEq' },
        { lead: '戻しても、同じ場所を通る', text: '初速と向きは、兵の番号から引いた乱数で決まる。同じ番号と同じ時刻なら、何度でも同じ位置。だから巻き戻しも、録画との一致も、追加の費用なしで成り立つ。', sec: 12, cam: [-24, 8, 22], look: [4, 6, 30], ease: 'inout', knobs: ['arrowT'], sweep: { knob: 'arrowT', from: 2.6, to: 0 }, draw: 'arrowEq' },
        { lead: '火花も、筒先の煙も同じ', text: '筒先の閃光と白煙、刃の火花も、技の時刻が決まった窓に入った時だけ形を持つ。窓の外では頂点を画面の外へ捨てる。', sec: 9, cam: [-12, 4, 10], look: [2, 1.6, 24], ease: 'inout' },
      ],
      numbers: [['矢の寿命', '2.7 s', 'troops.js arrow'], ['初速', '34 + 8×乱数 m/s、仰角 .20〜.42 rad', 'troops.js arrow'], ['閃光', '0.11 s', 'troops.js flash'], ['筒先の煙', '3.6 s、7枚の板', 'troops.js gsm'], ['一度に渡す番号の上限', '9,000', 'troops.js FN']],
      code: { file: 'troops.js', title: '矢の位置（頂点シェーダー）', text: `float t=C2.y-…;  if(t<0.||t>2.7) return;       // C2.y：いまの技の経過時刻
float S=uScale[2], s=h1(iid*.37), el=.20+.22*h1(iid*.91);
vec3 v=normalize(fwd*cos(el)+vec3(0,sin(el),0)+rgt*(s-.5)*.10)*(34.+8.*s),
     p=A.xyz+(fwd*.8+vec3(0,1.42,0))*S+v*t-vec3(0,4.9*t*t,0),
     d=normalize(v-vec3(0,9.8*t,0));` },
      refs: [],
      limits: '状態が無いので、何かに当たって止まることはできない。矢は時間で消える。射手が飛んでいる間に向きを変えると、矢の根元の位置も一緒に動く。',
    },
    {
      id: '8-6', title: '61MB の中身',
      question: 'この作品の容量は、何が占めている？',
      answer: '半分以上が戦況の記録。プログラムは 1.4MB で、兵や馬の形、動き、草木は起動時に作る。',
      scene: { t: 9.6, at: SPOT, cam: [40, 90, 200], look: [0, 0, 0], fov: 38, play: true, rate: 6, weather: null },
      beats: [
        { lead: 'この盆地ぜんぶで、61MB', text: '配布する site/ の全ファイルを測った合計。128 本、61,009,139 バイト。three.js r160 は CDN から読むので、この中には入っていない。', sec: 8, cam: [20, 70, 160], look: [0, 0, 0], ease: 'inout', big: ['61.0', 'MB'] },
        { lead: '面積が、そのまま容量', text: '一番大きいのは 33 本の戦況の記録で 32.0MB。次が地表マップ 11.0MB、札と図鑑に使う顔の絵 10.1MB。この3つで 87% になる。', sec: 13, cam: [0, 60, 140], look: [0, 0, 0], ease: 'inout', draw: 'treemap' },
        { lead: '橙の小さな四角が、プログラムのすべて', text: 'JavaScript は 28 本、1.4MB。描画エンジン、17万人の動き、戦況の計算まで含む。モデルのファイルは、頭と手の 1.3MB だけ。', sec: 10, cam: [-20, 50, 120], look: [0, 0, 0], ease: 'inout', draw: 'treemapCode' },
        { lead: '四分の一は、文字にするための水増し', text: '記録の中身は gzip で 24.0MB だが、base64 の文字列として置くので 4/3 倍になる。サーバー無しで HTML を直に開いても動くことを優先した。', sec: 11, cam: [-30, 34, 90], look: [0, 0, 0], ease: 'inout', draw: 'base64' },
      ],
      numbers: [['合計', '61,009,139 B・128 本', 'site/ を実測（2026-12-24）'], ['戦況の記録', '32,015,740 B・33 本', 'site/data/replay/'], ['記録の gzip', '24,010,781 B（展開後 90,357,732 B）', '33本を展開して実測'], ['地表マップ', '10,979,182 B', 'site/data/ground.js'], ['顔の絵', '10,105,871 B・52 枚', 'site/img/faces/'], ['プログラム', '1,428,264 B・28 本', 'site/js/']],
      code: { file: 'battle.js', title: '記録を通常のスクリプトとして読む', text: `// file:// 直開きにも対応するため、必要な一時点だけを通常のスクリプトとして読む。
script.src=path; document.head.appendChild(script);
…
const chars=atob(script.dataset.point);
const bytes=Uint8Array.from(chars,c=>c.charCodeAt(0));
return await new Response(new Blob([bytes]).stream()
  .pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();` },
      refs: [],
      limits: 'base64 をやめて .gz を直に置けば、記録だけで 8.0MB 減る。ただし fetch が要るので、file:// では開けなくなる。解説モードを足した後の容量は、この数字に含まない。',
    },
    {
      id: '8-7', title: '好きな時刻へ、飛ぶ',
      question: '乱数なしの計算を、途中の時刻から始めるには？',
      answer: '15分おきの記録を読み、残りだけを計算する。計算が決定論なので、続きは必ず同じになる。',
      scene: { t: 7.7, at: SPOT, cam: [30, 90, 210], look: [0, 0, 0], fov: 38, play: true, rate: 20, weather: null },
      beats: [
        { lead: '午前7時42分。両軍はまだ向き合っている', text: '戦況の計算は 7:30 から2秒刻み、乱数なし。ある時刻の状態は、始まりから順に計算すれば必ず求まる。ただし夕方までは一万七千歩ある。', sec: 9, cam: [10, 70, 170], look: [0, 0, 0], ease: 'inout', draw: 'timeline' },
        { lead: '12時30分へ、いま飛ぶ', text: '直前の記録を読んで展開し、そこからの残りだけを計算して追いつく。上の表示が、この機械で実際に掛かった時間と、計算した刻みの数。', sec: 10, cam: [0, 70, 170], look: [0, 0, 0], ease: 'inout', draw: 'timeline', anim: 'jumpA' },
        { lead: '10時20分へ、戻る', text: '戻る時も同じ。逆向きの計算はせず、手前の記録から進める。一度通った時刻は、メモリーの中にも 30 分おきに 32MiB まで残す。', sec: 10, cam: [-10, 60, 150], look: [0, 0, 0], ease: 'inout', draw: 'timeline', anim: 'jumpB' },
        { lead: '足取りを、縮みやすい並びに変える', text: '上は兵の足取りの生のバイト、下は前の値との差をとり、同じ桁のバイトを集めた並び。黒が 0。値は一つも変えず、gzip が効く形にしてある。', sec: 13, cam: [-16, 40, 110], look: [0, 0, 0], ease: 'inout', draw: 'bytesView' },
      ],
      numbers: [['記録', '33 点・900 秒おき（8:45 など）', 'site/data/replay/'], ['1歩', '2 秒。最大 450 歩で追いつく', 'battle.js SIM_DT'], ['1点の大きさ', '展開後 2.0〜3.0 MB', '33本を展開して実測'], ['足取りの gzip', '9,492,261 → 6,197,842 B（33本の合計）', '並べ替えの有無で実測'], ['メモリー内の記録', '1800 秒おき、32 MiB まで', 'battle.js ReplayPoints']],
      code: { file: 'battle.js', title: 'squeeze()：差分とバイトの並べ替え', text: `const squeeze=paths=>{
  const u=new Uint32Array(paths.buffer,paths.byteOffset,paths.length),
        n=u.length, o=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    const d=(u[i]-(i<4?0:u[i-4]))>>>0;              // 4つ前（同じ成分）との差
    o[i]=d; o[n+i]=d>>>8; o[2*n+i]=d>>>16; o[3*n+i]=d>>>24;
  } return o; };` },
      refs: [],
      limits: '記録の大半は足取りではなく、JSON で書いた部隊の状態（展開後 90.4MB のうち 78.2MB）。並べ替えが効くのは残りの 12.2MB だけで、次に縮めるなら JSON の側。煙の見た目など、戦況に関わらない物は厳密には一致しない。',
    },
    {
      id: '8-8', title: 'テクスチャは、三つの生まれ方',
      question: 'どれが画像で、どれが起動時に作った物で、どれがデータ？',
      answer: '画像から読むのは 6 枚だけ。残りは起動時に描いた物か、数値を入れた data texture か、毎フレームの描画先。',
      scene: { t: 9.6, at: SPOT, cam: [20, 24, 80], look: [0, 2, 0], fov: 38, play: true, rate: 2, weather: null },
      beats: [
        { lead: '画像として配っているのは、この6枚', text: '地表の色は JPEG、材質マスク・畦の距離・川の距離は PNG で、どれも 4020×2571。地面の質感は 1024² の1枚を全体で使い回す。木の色分けは GPU へ送らず、配置だけに使う。', sec: 12, cam: [10, 16, 60], look: [0, 2, 0], ease: 'inout', draw: 'texImages' },
        { lead: '起動時に、描いて作る', text: '家紋のアトラスと葉の絵は canvas、木の板 2304×3328 が2枚は GPU への焼き込み。雲と霧が引く 64³ の 3D ノイズは、CPU で計算して送る。', sec: 12, cam: [0, 12, 48], look: [0, 2, 0], ease: 'inout', draw: 'texBaked' },
        { lead: '絵ではなく、数の表', text: '動き、木の位置、組の状態、兵の姿勢。どれも RGBA32F で、texelFetch で番地を指定して読む。フィルターは掛けない。左の三つは起動時だけ、右の二つは毎フレーム変わる。', sec: 12, cam: [-8, 10, 42], look: [0, 2, 0], ease: 'inout', draw: 'texData' },
        { lead: '配ると13MBの絵が、VRAM では216MiB', text: '棒は、いまの画質での実物の大きさと形式から計算した値。JPEG や PNG は、GPU の上では RGBA8 に広がる。影の深度は画質で変わり、最高では 4096² が4段で一番大きい。', sec: 13, cam: [-16, 14, 52], look: [0, 2, 0], ease: 'inout', draw: 'vram' },
      ],
      numbers: [['地表の色', '4020×2571 JPEG → sRGB8_A8 + mip', 'world.js W.load'], ['マスク・畦・川', '4020×2571 PNG → RGBA8 + mip', 'world.js W.load'], ['地面の質感', '1024² JPEG。3チャンネルに3種の濃淡（Poly Haven、CC0）', 'data/ground_detail.js'], ['家紋', '2048×(384×行) RGBA8、canvas', 'troops.js crestAtlas()'], ['木の板', '2304×3328 RGBA8 + mip × 2', 'trees.js bakeTrees()'], ['3D ノイズ', '64³ RGBA8', 'engine.js makeNoise()'], ['影', '4096² D24 × 4（最高・極）', 'engine.js makeShadows()']],
      code: { file: 'world.js', title: '画像の読み込みは、この1行', text: `const [map, mask, lev, wat, gr, tim] = await Promise.all([
  load(window.GROUND_JPG, true), load(window.GROUND_MASK), load(window.GROUND_LEVEE),
  load(window.GROUND_WATER), load(window.GROUND_DETAIL, false, THREE.RepeatWrapping),
  (async () => { const i = new Image(); i.src = window.GROUND_TREES; await i.decode(); return i; })()]);` },
      refs: [],
      limits: 'BC7 や KTX2 の圧縮テクスチャを使っていないので、1枚あたりの VRAM は非圧縮のまま。川の距離は1チャンネルしか要らないのに RGBA8 で持っている。棒は大きさと形式からの計算で、ドライバーの詰め物は含まない。',
    },
    {
      id: '8-9', title: '旗の模様は、白黒の一枚から',
      question: '部隊ごとに違う旗を、何枚の絵で描いている？',
      answer: '1枚。紋の形だけを白黒で持ち、地色と紋の色は部隊の表から引いて、画素ごとに混ぜる。',
      scene: { t: 8.05, at: 'fukushima', cam: [10, 5, 26], look: [0, 2.6, 0], fov: 32, play: true, rate: 1.2, weather: null },
      beats: [
        { lead: '旗の数だけ、絵があるわけではない', text: '背の旗指物、組の幟、大将の馬印。模様はすべて同じアトラスから引く。', sec: 7, cam: [4, 4, 18], look: [0, 2.6, 0], ease: 'inout' },
        { lead: '起動時に、紋を一つずつ描く', text: '1マス 256×384 を8列に並べ、円・弧・ベジェで紋を組み立てる。文字の紋は明朝体のフォントで描く。色は入れず、形だけを白で置く。', sec: 11, cam: [2, 3.6, 15], look: [0, 2.6, 0], ease: 'inout', draw: 'crest' },
        { lead: '地色と紋の色は、後で混ぜる', text: 'アトラスの赤チャンネルを重みにして、部隊の地色と紋の色を混ぜる。同じ形を何色にも使え、色を変えても絵を描き直さなくてよい。', sec: 11, cam: [-2, 3.4, 13], look: [0, 2.6, 0], ease: 'inout', draw: 'crestMix' },
        { lead: '布の揺れは、頂点で', text: '時刻と兵ごとのずれを入れた二つの sin で布をたわませ、竿から遠い側ほど大きく振る。走れば、その速さで後ろへ流れる。', sec: 9, cam: [-6, 3.8, 15], look: [0, 2.8, 0], ease: 'inout' },
        { lead: '遠くなるほど、旗の割合を増やす', text: '近景で全員が旗を差すと顔が見えない。遠景では旗が無いと軍勢に見えない。徒歩の兵は、近くで 13%、340m より遠くで 72% に旗を持たせる。詳しくは巻2。', sec: 11, cam: [-30, 60, 160], look: [0, 2, 0], ease: 'inout', knobs: ['flagAll'] },
      ],
      numbers: [['1マス', '256×384、8列', 'troops.js TW・THH・AT'], ['異方性', '8', 'troops.js crestAtlas()'], ['旗の割合（徒歩）', '.13 → .72（90→340 m）', 'troops.js TROOP_VS'], ['旗の割合（騎馬・母衣武者など）', '.80／.85 から 1 へ', 'troops.js TROOP_VS']],
      code: { file: 'troops.js', title: '旗の色（フラグメントシェーダー）', text: `vec2 t=(vec2(mod(k,uCrestN.x),floor(k/uCrestN.x))+vec2(e.x,1.-e.y))/uCrestN;
m=texture(tCrest,vec2(t.x,1.-t.y)).r;          // 紋の形
c=mix(vfc,vcc,m);                               // 地色と紋の色
float w=texture(tGrain,q*vec2(.5,1.2)+vm.x).g; c*=.86+.24*w;   // 布目
float hem=smoothstep(.0,.03,min(min(q.x,1.-q.x),min(q.y,1.-q.y))); c*=.75+.25*hem;
ro=.9; tr=.72;                                  // 逆光で透ける` },
      refs: [],
      limits: 'アトラスは距離場ではなく普通の濃淡なので、旗のすぐ前まで寄ると紋の縁がにじむ。文字の紋は、見る人の機械に入っている明朝体で形が変わる。',
    },
    {
      id: '8-10', title: '木の配置は、240KB の4色画像',
      question: '何十万本もの木の位置を、どう配っている？',
      answer: '配っていない。森と水を塗り分けた4色の PNG と固定の種から、起動時に全員が同じ森を植える。',
      scene: { t: 9.6, at: [-2511, 300], cam: [0, 220, 800], look: [0, 60, -1000], fov: 38, play: true, rate: 4, weather: null },
      beats: [
        { lead: 'いま、この盆地に植わっている木', text: '本数は画質で変わる。最高と極では 8m の格子に1本ずつ候補を置き、軽くするほど格子を広げる。どの画質でも、同じ画質なら必ず同じ森になる。', sec: 9, cam: [0, 180, 660], look: [0, 60, -1000], ease: 'inout', big: ['@trees', '本'] },
        { lead: '元になる絵は、これ一枚', text: '4020×2571、1画素 2bit の PNG。GPU には送らず、canvas で画素を読んで「森・水・その他」を判定するだけに使う。', sec: 11, cam: [0, 260, 760], look: [0, 60, -1000], ease: 'inout', draw: 'treeMap' },
        { lead: '格子をずらして、種をまく', text: '木を消して、植えた位置だけを出した。格子の中を乱数でずらし、森では候補の 16% を間引いて隙間を作る。色は樹種。杉・松・広葉・もみじ。', sec: 13, cam: [40, 300, 640], look: [0, 40, -900], ease: 'inout', anim: 'treeDots', draw: 'treeLegend' },
        { lead: '一本は、32バイト', text: '位置と大きさで1テクセル、向き・縦の伸び・色・樹種で1テクセル。色は 24bit を1つの float に詰める。近くの木も遠くの板も影も、同じ表を読む。', sec: 11, cam: [20, 120, 420], look: [0, 60, -700], ease: 'inout', draw: 'treeData' },
      ],
      numbers: [['格子', '軽量 13.5／高 10／最高・極 8 m', 'PRESETS_Q.*.treeStep'], ['乱数の種', '1600', 'world.js buildTrees()'], ['1本', 'RGBA32F × 2 テクセル = 32 B', 'world.js buildTrees()'], ['元画像', '240,581 B の PNG（base64 で 331,754 B のファイル）', 'data/trees.js']],
      code: { file: 'world.js', title: '1本の書き込み', text: `d.set([x, y, z, s,                          // 1テクセル目：位置と大きさ
       rnd() * 6.28, hs,                      // 2テクセル目：向き、縦の伸び
       e(a[0]) + e(a[1]) * 256 + e(a[2]) * 65536,   //   色（8bit×3）
       k], i * 8);                            //   樹種
if (cutHere(W.cut, x, z)) { d.fill(0, i * 8, i * 8 + 8); continue; }
/* 乱数は使い切ってから抜く。残る木の姿と並びは変わらない */` },
      refs: [],
      limits: '格子に乱数を足しただけで、blue noise ではない。二本が重なることも、小さな空き地が偶然できることもある。木の形・色づき・板への焼き込みは巻4で扱う。',
    },
  ],

  setup(kit) {
    const G = { ...window.__g, camera: kit.camera, heightAt: kit.heightAt }, { eng, troops, world, U, T3 } = kit, R = eng.r, gl = R.getContext(), W = world, TU = troops.U;
    const men = () => kit.sim().cohorts.reduce((s, g) => s + g.n, 0);
    // big の '@men' などを、開いた時に実測の関数へ差し替える
    const live = { '@men': () => fmt(men()), '@trees': () => fmt(W.treeCount) };
    for (const c of this.chapters) for (const b of c.beats) { if (typeof b.big?.[0] === 'string' && live[b.big[0]]) b.big[0] = live[b.big[0]]; if (typeof b.anim === 'string') b.anim = ((n) => (kt, k, now) => anims[n]?.(kt, k, now))(b.anim); }
    const once = {}; const anims = {};
    const D = (n, f) => kit.draw(n, (g, ...a) => { SF = kit.safe; SF.r = SF.x + SF.w; f(g, ...a); });
    const TX = (g, t, b, o) => { g.clearRect(b.x, b.y, b.w, b.h); kit.tex(g, t, b, { noframe: true, ...o }); };
    const onBeat = (ch, f) => { for (let i = 0; i < 8; i++) kit.on(`beat:${ch}:${i + 1}`, () => f(i)); };
    // 数値の表を色で見る：値の小数部をそのまま RGB にする。1行目が上
    const table = (n, get, body = 'fract(a.xyz/400.+.5)') => kit.pass(n, `uniform highp sampler2D tX; void main(){ ivec2 z=textureSize(tX,0); vec4 a=texelFetch(tX,ivec2(vec2(vUv.x,1.-vUv.y)*vec2(z)),0); o=vec4(${body},1.); }`, { tX: get });
    table('tbPose', () => TU.tP0.value, 'a.y<-400.?vec3(.03):fract(a.xzw/vec3(900.,900.,6.2832)+.5)'); table('tbCohort', () => TU.cohortMap.value); table('tbInst', () => TU.tInst.value); table('tbClip', () => TU.tClip.value, 'a.xyz*.5+.5'); table('tbTree', () => treeTex());
    const fire = (key, k, at, fn) => { if (k < at) { once[key] = 0; return; } if (once[key]) return; once[key] = 1; fn(); };

    // ───── 8-1 転送量。WebGL の命令を横取りして数える ─────
    const up = { hook: false, a: [0, 0, 0], h: [] };
    const hook = () => { if (up.hook) return; up.hook = true; const P = WebGL2RenderingContext.prototype;
      gl.texSubImage2D = function (...a) { const s = a[8]; if (s?.byteLength) { const w = a[4], h = a[5]; up.a[w === 512 ? 1 : 0] += s.byteLength; } return P.texSubImage2D.apply(gl, a); };
      gl.bufferSubData = function (...a) { up.a[2] += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2].byteLength; return P.bufferSubData.apply(gl, a); };
      gl.bufferData = function (...a) { if (a[1]?.byteLength) up.a[2] += a[1].byteLength; return P.bufferData.apply(gl, a); }; };
    const unhook = () => { if (!up.hook) return; up.hook = false; delete gl.texSubImage2D; delete gl.bufferSubData; delete gl.bufferData; };
    kit.on('enter:8-1', () => { up.h.length = 0; up.a = [0, 0, 0]; hook(); }); kit.on('leave:8-1', unhook); onBeat('8-1', (i) => { if (i === 3) { up.h.length = 0; up.skip = 3; } });
    D('upload', (g) => { if (up.skip > 0) up.skip--; else up.h.push(up.a); up.a = [0, 0, 0]; if (!up.h.length) return; if (up.h.length > 180) up.h.shift(); const n = Math.min(60, up.h.length), av = [0, 1, 2].map((i) => up.h.slice(-n).reduce((s, x) => s + x[i], 0) / n), all = av[0] + av[1] + av[2], full = men() * 48, x = SF.x + 14, y = SF.y + 14, w = Math.min(460, g.w * .36), h = 130, mx = Math.max(full * 1.1, ...up.h.map((q) => q[0] + q[1] + q[2]));
      panel(g, x - 14, y - 14, w + 28, h + 134); T(g, `CPU→GPU　${KiB(all)} KiB／フレーム`, x, y + 6, { s: 19, b: 1, c: C.hot }); const Y = y + 26, bw = w / 180, cl = [C.in, '#b59cff', C.hot]; up.h.forEach((q, i) => { let b = Y + h; q.forEach((v, j) => { const k = v / mx * h; g.fillStyle = cl[j]; g.fillRect(x + i * bw, b - k, Math.max(1, bw - .4), k); b -= k; }); });
      const fy = Y + h - full / mx * h; g.setLineDash([6, 5]); line(g, x, fy, x + w, fy, C.off); g.setLineDash([]); T(g, `全員の姿勢を送ると ${KiB(full)} KiB（計算値）`, x + w, fy - 10, { a: 'right', s: 12, c: '#c5cad0' }); line(g, x, Y + h, x + w, Y + h, 'rgba(255,255,255,.4)', 1);
      [['組の状態など', av[0]], ['個別 AI の兵', av[1]], ['描く番号の並び', av[2]]].forEach(([s, v], i) => { const yy = Y + h + 20 + i * 22; g.fillStyle = cl[i]; g.fillRect(x, yy - 6, 12, 12); T(g, s, x + 20, yy, { s: 13 }); T(g, `${KiB(v)} KiB`, x + 230, yy, { a: 'right', s: 13, mono: 1 }); }); T(g, '1目盛り＝1フレーム', x + w, Y + h + 20, { a: 'right', s: 11.5, c: C.off }); });
    const eachCohort = (f) => { const S = kit.sim(); for (const c of S.cohorts) if (c.n && c.company?.unit?.status !== 'gone') f(c); };
    D('cohorts', (g) => { up.a = [0, 0, 0]; g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, 0, g.w, g.h); let n = 0, seen = 0; eachCohort((c) => { n++; const p = kit.project(c.x, G.heightAt(c.x, c.z) + 2, c.z); if (!p.on) return; seen++; const e = kit.project(c.x + Math.sin(c.yaw) * 7, G.heightAt(c.x, c.z) + 2, c.z + Math.cos(c.yaw) * 7); line(g, p.x, p.y, e.x, e.y, 'rgba(255,165,61,.8)', 1.6); g.fillStyle = C.hot; g.beginPath(); g.arc(p.x, p.y, 3.4, 0, 7); g.fill(); }); panel(g, SF.x, SF.y, 300, 62); T(g, `${fmt(n)} 組`, SF.x + 18, SF.y + 22, { s: 21, b: 1, c: C.hot }); T(g, `いま画面に ${fmt(seen)} 組　線は向き`, SF.x + 18, SF.y + 47, { s: 13 }); });
    D('cpuGpu', (g) => { up.a = [0, 0, 0]; const y = SF.y + 34, h = 200, wl = 190, wr = 300, xl = SF.x + 14, xr = SF.r - wr - 14, P = TU.tP0.value, M = TU.cohortMap?.value ?? null; panel(g, xl - 14, y - 34, wl + 28, h + 74); T(g, 'CPU が送る：組の状態', xl, y - 16, { s: 14, b: 1, c: C.in }); if (M) TX(g, 'tbCohort', box(xl, y, wl, h)); g.strokeStyle = C.in; g.lineWidth = 2; g.strokeRect(xl, y, wl, h); T(g, M ? `${M.image.width}×${M.image.height} RGBA32F` : 'RGBA32F', xl, y + h + 18, { s: 12, mono: 1 });
      panel(g, xr - 14, y - 34, wr + 28, h + 74); T(g, 'GPU が書く：兵の姿勢', xr, y - 16, { s: 14, b: 1, c: C.hot }); if (P) TX(g, 'tbPose', box(xr, y, wr, h)); g.strokeStyle = C.hot; g.strokeRect(xr, y, wr, h); T(g, P ? `${P.image.width}×${P.image.height} RGBA32F ×3　1テクセル＝1人` : '', xr, y + h + 18, { s: 12, mono: 1 });
      // 画面の中央に一番近い組を、両方の小窓と結ぶ
      let b = null, bd = 1e9; eachCohort((c) => { const p = kit.project(c.x, G.heightAt(c.x, c.z) + 1.4, c.z); if (!p.on) return; const d = Math.hypot(p.x - g.w / 2, p.y - g.h * .6); if (d < bd) { bd = d; b = [c, p]; } }); if (!b) return; const [c, p] = b; if (M) { const u = (c.id % 64 * 3 + 1.5) / M.image.width, v = (Math.floor(c.id / 64) + .5) / M.image.height; line(g, xl + u * wl, y + v * h, p.x, p.y, C.in, 2); g.fillStyle = C.in; g.beginPath(); g.arc(xl + u * wl, y + v * h, 4, 0, 7); g.fill(); } g.strokeStyle = C.hot; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y, 46, 20, 0, 0, 7); g.stroke(); txt(g, `第${c.id}組　${c.n}人　結束 ${(+c.cohesion || 0).toFixed(2)}`, p.x, p.y + 38, { a: 'center', s: 15, b: 1 }); line(g, p.x + 46, p.y, xr, y + h * .5, C.hot, 2); });

    // ───── 8-2 翻訳の引っかかりを、その場で起こして測る ─────
    const fr = { h: [], last: 0, ev: [] }, jobRT = new T3.WebGLRenderTarget(8, 8), jobCam = new T3.Camera(), jobGeo = new T3.BufferGeometry().setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const jobs = [];
    const cold = () => { const m = eng.p.light.mat.clone(); m.uniforms = eng.p.light.mat.uniforms; m.fragmentShader = m.fragmentShader.replaceAll('2.399963', (2.399963 + Math.random() * 1e-5).toFixed(12)).replace('float g=textureLod(uTerr', `float g=${(Math.random() * 1e-9).toExponential(6)}+textureLod(uTerr`); const s = new T3.Scene(), q = new T3.Mesh(jobGeo, m); q.frustumCulled = false; s.add(q); jobs.push(m); return s; };
    const drawJob = (s) => { const o = R.getRenderTarget(); R.setRenderTarget(jobRT); const t = performance.now(); R.render(s, jobCam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); R.setRenderTarget(o); return performance.now() - t; };
    anims.coldSync = (_, k) => { for (const [i, a] of [.22, .62].entries()) fire('cs' + i, k, a, () => { const ms = drawJob(cold()); fr.ev.push({ t: performance.now(), s: `いきなり描く　${ms.toFixed(0)} ms 停止`, c: C.seg[0] }); }); };
    anims.coldAsync = (_, k) => { for (const [i, a] of [.18, .56].entries()) fire('ca' + i, k, a, () => { const s = cold(), o = R.getRenderTarget(), t = performance.now(); R.setRenderTarget(jobRT); const p = R.compileAsync(s, jobCam); R.setRenderTarget(o); fr.ev.push({ t, s: '裏で翻訳を開始', c: C.in }); p.then(() => { const w = performance.now() - t, ms = drawJob(s); fr.ev.push({ t: performance.now(), s: `${w.toFixed(0)} ms 後に描く　停止 ${ms.toFixed(0)} ms`, c: C.seg[1] }); }); }); };
    kit.on('enter:8-2', () => { fr.h.length = 0; fr.ev.length = 0; fr.last = 0; }); kit.on('leave:8-2', () => { jobs.splice(0).forEach((m) => m.dispose()); });
    D('frames', (g) => { const t = performance.now(); if (fr.last && kit.beat.t > .5 || fr.h.length) fr.h.push([t, t - fr.last]); fr.last = t; const span = 9000; while (fr.h.length && t - fr.h[0][0] > span) fr.h.shift(); const x = SF.x + 16, w = SF.w - 32, y = SF.y + 30, h = 150, mx = Math.max(60, ...fr.h.map((q) => q[1])) * 1.1, X = (s) => x + w * (1 - (t - s) / span), Y = (v) => y + h - v / mx * h; panel(g, x - 16, y - 30, w + 32, h + 62); T(g, '1コマの時間（ms）', x, y - 14, { s: 14, b: 1, c: C.hot });
      let gy = 1e9; for (const v of [16.7, 33.3, 100, 200, 400, 800]) if (v < mx && gy - Y(v) > 17) { gy = Y(v); g.setLineDash([4, 6]); line(g, x, Y(v), x + w, Y(v), 'rgba(255,255,255,.22)', 1); g.setLineDash([]); T(g, String(v), x + w - 4, Y(v) - 8, { a: 'right', s: 11, c: C.off }); } fr.h.forEach(([s, v]) => { const a = Math.max(x, X(s - v)), b = X(s); g.fillStyle = v > 150 ? C.seg[0] : C.in; g.fillRect(a, Y(v), Math.max(1, b - a - 1), y + h - Y(v)); });
      fr.ev = fr.ev.filter((e) => t - e.t < span); fr.ev.forEach((e, i) => { line(g, X(e.t), y, X(e.t), y + h, e.c, 1.5); T(g, e.s, Math.min(X(e.t) + 6, x + w - 230), y + 12 + (i % 3) * 20, { s: 14, b: 1, c: e.c }); }); T(g, '← 9秒前', x, y + h + 16, { s: 12, c: C.off }); T(g, 'いま', x + w, y + h + 16, { a: 'right', s: 12, c: C.off }); });
    const src = (p) => { try { return (gl.getAttachedShaders(p.program) ?? []).reduce((a, q) => a + (gl.getShaderSource(q)?.length ?? 0), 0); } catch { return 0; } };
    D('programs', (g) => { const P = R.info.programs; if (once.pn !== P.length) { once.pn = P.length; once.ps = P.map(src).filter(Boolean).sort((a, b) => b - a); } const L = once.ps, n = L.length, x = SF.x + 16, y = SF.y + 40, W0 = SF.w - 32, cw = Math.min(26, W0 / Math.max(1, n)), h = 130, mx = L[0] ?? 1, k = ease(kit.beat.k * 2.2) * n; panel(g, x - 16, y - 40, SF.w, h + 74); T(g, `翻訳済みのシェーダー　${n} 組`, x, y - 20, { s: 18, b: 1, c: C.hot }); T(g, `GLSL の合計　${fmt(L.reduce((a, b) => a + b, 0))} 文字`, x + W0, y - 20, { a: 'right', s: 15, b: 1 }); L.forEach((s, i) => { const e = ease(k - i), q = s / mx * h * e; g.fillStyle = i < k && i > k - 2 ? C.hot : C.in; g.fillRect(x + i * cw, y + h - q, cw - 3, q); }); T(g, '棒1本＝頂点＋フラグメントの1組。高さは three.js が展開した後の文字数。解説用に作った版も含む', x, y + h + 18, { s: 12, c: '#c5cad0' }); });

    // ───── 8-3 読み戻し。同じ1行を、同期と PBO で読み比べる ─────
    const rd = { sync: false, on: false, ms: { s: [], a: [] }, pend: null, tl: [], f: 0, lag: [] }, rbuf = new Float32Array(512 * 4);
    kit.knob('syncRead', { label: '直接 readPixels で読む', bool: true, get: () => rd.sync, set: (v) => { rd.sync = !!v; } });
    const poseRT = () => { const a = TU.tP0.value; for (const t of rd.rts ??= []) if (t.texture[0] === a) return t; return null; };
    // 姿勢の MRT は外から触れないので、同じテクスチャを付けた読み取り専用の framebuffer を作る
    const fbo = () => { const tx = TU.tP0.value, w = tx && R.properties.get(tx).__webglTexture; if (!w) return null; rd.fb ??= new Map(); let f = rd.fb.get(w); if (!f) { const o = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); f = gl.createFramebuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, w, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o); rd.fb.set(w, f); } return f; };
    const probe = () => { const f = fbo(); if (!f) return; rd.f++; const o = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); const t0 = performance.now(); let used = false;
      if (rd.sync) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, 512, 1, gl.RGBA, gl.FLOAT, rbuf); used = true; }
      else { if (rd.pend && gl.clientWaitSync(rd.pend.s, 0, 0) !== gl.TIMEOUT_EXPIRED) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rd.pend.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, rbuf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(rd.pend.b); gl.deleteSync(rd.pend.s); rd.tl.push({ a: rd.pend.t, b: performance.now(), n: rd.f - rd.pend.f }); rd.pend = null; used = true; }
        if (!rd.pend) { const b = gl.createBuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 512 * 16, gl.STREAM_READ); gl.readPixels(0, 0, 512, 1, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); rd.pend = { b, s, t: performance.now(), f: rd.f }; used = true; } }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o); if (used) { const L = rd.ms[rd.sync ? 's' : 'a']; L.push(performance.now() - t0); if (L.length > 90) L.shift(); } if (rd.tl.length > 200) rd.tl.splice(0, 100); };
    const dropPend = () => { if (rd.pend) { gl.deleteBuffer(rd.pend.b); gl.deleteSync(rd.pend.s); rd.pend = null; } };
    anims.readSync = () => { if (rd.b !== 1) { rd.b = 1; dropPend(); rd.sync = true; } }; anims.readAsync = () => { if (rd.b !== 2) { rd.b = 2; rd.sync = false; } };
    kit.on('enter:8-3', () => { rd.b = 0; rd.ms = { s: [], a: [] }; rd.tl.length = 0; }); kit.on('leave:8-3', () => { rd.sync = false; dropPend(); if (rd.fb) { for (const f of rd.fb.values()) gl.deleteFramebuffer(f); rd.fb = null; } });
    D('readRows', (g) => { const N = troops.near, P = TU.tP0.value; if (!P) return; const w = 330, h = w * P.image.height / P.image.width, x = SF.r - w - 14, y = SF.y + 34; panel(g, x - 14, y - 34, w + 28, h + 74); T(g, '姿勢テクスチャ（1行＝512人）', x, y - 16, { s: 14, b: 1, c: C.hot }); TX(g, 'tbPose', box(x, y, w, h)); const rows = N.rows ? [...N.rows.keys()] : []; g.fillStyle = 'rgba(255,165,61,.85)'; for (const r of rows) { g.fillRect(x, y + r / P.image.height * h - 1.5, w, 4); g.beginPath(); const yy = y + r / P.image.height * h; g.moveTo(x - 4, yy); g.lineTo(x - 13, yy - 6); g.lineTo(x - 13, yy + 6); g.fill(); } { let q = null, bd = 1e9; for (const [, t] of N.at) for (const a of t.list) { if (!(a.ex > .5)) continue; const p = kit.project(a.x, G.heightAt(a.x, a.z) + 1.6, a.z); if (!p.on || p.x > x - 60) continue; const d = Math.hypot(p.x - g.w * .45, p.y - g.h * .45); if (d < bd) { bd = d; q = [a, p]; } } if (q) { const r = Math.floor(q[0].id / 512); kit.link(g, [x + (q[0].id % 512) / 512 * w, y + (r + .5) / P.image.height * h], [q[1].x, q[1].y]); txt(g, `第 ${fmt(q[0].id)} 番`, q[1].x, q[1].y - 22, { a: 'center', s: 14, b: 1, c: C.hot }); } } T(g, `読み戻し中 ${N.want.length} 組・${rows.length} 行　届いた組 ${N.at.size}`, x, y + h + 18, { s: 13 }); for (const [, q] of N.at) for (const a of q.list) { if (!(a.ex > .5)) continue; const p = kit.project(a.x, G.heightAt(a.x, a.z) + 2.1, a.z); if (p.on) { g.fillStyle = C.hot; g.fillRect(p.x - 2, p.y - 2, 4, 4); } } });
    const med = (L) => L.length ? [...L].sort((a, b) => a - b)[L.length >> 1] : null;
    D('readBars', (g) => { probe(); const x = SF.x + 16, y = SF.y + 30, w = Math.min(520, g.w * .42), a = med(rd.ms.s), b = med(rd.ms.a), mx = Math.max(a ?? 0, b ?? 0, 1); panel(g, x - 16, y - 30, w + 32, 170); T(g, '読み戻しで CPU が使った時間（中央値・実測）', x, y - 12, { s: 14, b: 1 }); [['直接 readPixels', a, C.seg[0], rd.sync], ['PBO + fence', b, C.seg[1], !rd.sync]].forEach(([s, v, c, on], i) => { const yy = y + 30 + i * 48; T(g, s, x, yy - 14, { s: 14, b: on, c: on ? '#fff' : C.off }); g.fillStyle = c; if (v !== null) g.fillRect(x, yy, Math.max(2, v / mx * (w - 90)), 18); T(g, v === null ? '計測待ち' : v.toFixed(2) + ' ms', x + (v === null ? 0 : v / mx * (w - 90)) + 10, yy + 9, { s: 14, mono: 1 }); }); T(g, '読む量は同じ：512 テクセル × RGBA32F = 8 KiB', x, y + 124, { s: 12, c: C.in }); });
    D('readTimeline', (g) => { probe(); const t = performance.now(), span = 700, x = SF.x + 24, w = SF.w - 48, y = SF.y + 96, X = (s) => x + w * (1 - (t - s) / span); fr.h2 ??= []; fr.h2.push(t); while (t - fr.h2[0] > span) fr.h2.shift(); panel(g, x - 24, SF.y, w + 48, 170); T(g, 'CPU', x - 12, y, { s: 12, c: C.in }); line(g, x, y, x + w, y, 'rgba(255,255,255,.4)', 1); for (const s of fr.h2) line(g, X(s), y - 9, X(s), y + 9, C.in, 2); const L = rd.tl.filter((e) => t - e.a < span); for (const e of [...L, ...rd.pend ? [{ a: rd.pend.t, b: t, n: null }] : []]) { const a = X(e.a), b = X(e.b), m = (a + b) / 2, h = Math.min(70, 16 + (b - a) * .3); g.strokeStyle = C.hot; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo(m, y - h * 1.6, b, y); g.stroke(); g.fillStyle = C.hot; g.beginPath(); g.arc(b, y, 4.5, 0, 7); g.fill(); if (e.n) T(g, `${e.n}`, m, y - h - 4, { a: 'center', s: 13, b: 1, c: C.hot }); } T(g, '弧の上の数字＝依頼から受け取りまでのフレーム数　縦線＝1フレーム', x, y + 34, { s: 13 }); T(g, `直近 ${span} ms`, x + w, y + 34, { a: 'right', s: 12, c: C.off }); const q = rd.tl.slice(-40).map((e) => e.b - e.a); if (q.length) T(g, `中央値 ${med(q).toFixed(1)} ms`, x, SF.y + 20, { s: 17, b: 1, c: C.hot }); });

    // ───── 8-4 塊のカリング ─────
    const ck = { m: null, n: 0, t: 0, all: 0, tr: 0 }; const makeChunks = () => { const L = W.chunks, P = [], S = 80; for (const c of L) { const { x, y, z } = c.c, h = Math.max(14, c.r - 113), o = c.k * 1.5; const q = [[-S, -S], [S, -S], [S, S], [-S, S]].map(([a, b]) => [x + a + o, z + b + o]); for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; P.push(a[0], y + h * .2, a[1], b[0], y + h * .2, b[1]); } } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(new Float32Array(P.length), 3)); const m = new T3.LineSegments(g, new T3.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9, depthTest: false, toneMapped: false })); m.frustumCulled = false; return m; };
    const paint = (cam) => { const f = new T3.Frustum().setFromProjectionMatrix(new T3.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), s = new T3.Sphere(), a = ck.m.geometry.attributes.color.array; ck.n = ck.tr = 0; ck.all = W.chunks.length; W.chunks.forEach((c, i) => { s.center.copy(c.c); s.radius = c.r; const on = f.intersectsSphere(s), v = on ? [.5, 2.6, 4.2] : [.55, .56, .60]; if (on) { ck.n++; ck.tr += c.n; } for (let j = 0; j < 8; j++) a.set(v, i * 24 + j * 3); }); ck.m.geometry.attributes.color.needsUpdate = true; };
    const offChunks = () => { if (ck.m) { kit.remove(ck.m); ck.m.geometry.dispose(); ck.m.material.dispose(); ck.m = null; } };
    anims.chunks = (_, k) => { if (!ck.m) { ck.m = makeChunks(); const c = G.camera; c.updateMatrixWorld(); paint(c); kit.add(ck.m); } }; kit.on('leave:8-4', () => { offChunks(); setCons(true); }); onBeat('8-4', (i) => { if (i !== 1) offChunks(); });
    D('chunkCount', (g) => { const x = SF.r - 306, y = SF.y + 14; panel(g, x - 14, y - 14, 320, 112); T(g, `描いた塊　${fmt(ck.n)}`, x, y + 6, { s: 18, b: 1, c: C.in }); T(g, `捨てた塊　${fmt(ck.all - ck.n)}`, x, y + 34, { s: 18, b: 1, c: '#aeb4bb' }); const w = 290, k = ck.all ? ck.n / ck.all : 0; g.fillStyle = C.off; g.fillRect(x, y + 52, w, 10); g.fillStyle = C.in; g.fillRect(x, y + 52, w * k, 10); T(g, `木 ${fmt(ck.tr)}／${fmt(W.treeCount)} 本`, x, y + 80, { s: 14 }); });
    // depth_greater を外した版。同じ uniforms を共有し、差し替えるだけ
    let cons = true; const alt = new Map(), hasCons = () => W.treeMesh?.some((t) => (t.orig ?? t.m.material).fragmentShader?.includes('DEPTH_GE\n')); const setCons = (v) => { v = !!v; if (v === cons) return; cons = v; for (const t of W.treeMesh ?? []) { const m = t.m.material; if (!v && m.fragmentShader?.startsWith('#extension GL_EXT_conservative_depth')) { let n = alt.get(m); if (!n) { n = new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, side: m.side, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace('#extension GL_EXT_conservative_depth : require\n#define DEPTH_GE\n', '') }); n.userData.shadow = m.userData.shadow; alt.set(m, n); } t.keep = m; t.m.material = n; } else if (v && t.keep) { t.m.material = t.keep; t.keep = null; } } gb.t = performance.now(); };
    kit.knob('conservative', { label: 'depth_greater を宣言する', bool: true, get: () => cons, set: setCons }); anims.conservativeFlip = (_, k) => { const v = Math.floor(k * 4) % 2 === 0; if (once.cf !== v) { once.cf = v; setCons(v); } };
    const gb = { on: [], off: [], t: 0 }, pickGB = () => { const q = kit.gpu?.(); if (!q) return null; const k = Object.keys(q).find((s) => /g-?buffer|gbuf|^gb$|Gバッファ/i.test(s)); return k ? q[k] : null; };
    D('gbTime', (g) => { const v = pickGB(); if (v !== null && Number.isFinite(v) && performance.now() - gb.t > 500) { const L = gb[cons ? 'on' : 'off']; L.push(v); if (L.length > 120) L.shift(); } const x = SF.x + 16, y = SF.y + 30, w = Math.min(500, g.w * .4), a = med(gb.on), b = med(gb.off), mx = Math.max(a ?? 0, b ?? 0, .5); panel(g, x - 16, y - 30, w + 32, 146); T(g, 'G-buffer の GPU 時間（中央値・この機械での実測）', x, y - 12, { s: 14, b: 1 }); if (v === null && a === null) { T(g, 'この環境では GPU 時間を測れません', x, y + 30, { s: 15 }); return; } [['depth_greater あり', a, C.seg[1], cons], ['なし', b, C.off, !cons]].forEach(([s, q, c, on], i) => { const yy = y + 28 + i * 44; T(g, s, x, yy - 12, { s: 13, b: on, c: on ? '#fff' : C.off }); if (q !== null) { g.fillStyle = c; g.fillRect(x, yy, q / mx * (w - 90), 16); } T(g, q === null ? '計測待ち' : q.toFixed(2) + ' ms', x + (q === null ? 0 : q / mx * (w - 90)) + 10, yy + 8, { s: 13, mono: 1 }); }); });

    // ───── 8-5 矢の時刻を上書きする ─────
    const ar = { u: { value: -1 }, keep: null, m: null }; const arrowOn = () => { if (ar.m) return; const m = eng.late.children.find((o) => o.material?.fragmentShader?.includes('tVolT') && /4\.9\*t\*t/.test(o.material.vertexShader)); if (!m) return; const a = m.material, n = a.clone(); n.uniforms = { ...a.uniforms, uScrub: ar.u }; const v = a.vertexShader.replace(/float t=C2\.y-([\d.]+);/, 'float t=uScrub>=0.?uScrub:C2.y-$1;'); if (v === a.vertexShader) return; n.fragmentShader = a.fragmentShader.replace('float hw=.0042;', 'float hw=.0042+max(px*.8,.012);').replace('o=vec4(c*(uSunCol*.10+vec3(.34,.37,.42))*al,al);', 'o=vec4(vec3(9.,3.6,.5)*al,al);'); n.vertexShader = v.replace('uniform vec2 uRes;', 'uniform vec2 uRes; uniform float uScrub;'); ar.m = m; ar.keep = a; m.material = n; };
    kit.on('enter:8-5', () => { ar.u.value = -1; arrowOn(); }); kit.on('leave:8-5', () => { ar.u.value = -1; if (ar.m) { ar.m.material.dispose(); ar.m.material = ar.keep; ar.m = null; } });
    kit.knob('arrowT', { label: '矢の時刻（−1 は実際の時刻）', min: -1, max: 2.7, step: .05, unit: ' s', nograph: true, get: () => ar.u.value, set: (v) => { ar.u.value = v < 0 ? -1 : v; } }); onBeat('8-5', (i) => { if (i === 0 || i === 3) ar.u.value = -1; });
    D('arrowEq', (g) => { const t = Math.max(0, ar.u.value), w = Math.min(520, g.w * .42), x = SF.r - w - 16, y = SF.y + 34, h = 130, el = .31, v0 = 38, X = (s) => x + s / 2.7 * w, H = (s) => 1.42 + v0 * Math.sin(el) * s - 4.9 * s * s; panel(g, x - 16, y - 34, w + 32, h + 88); T(g, 'p(t) = p₀ + v·t − ½·9.8·t²', x, y - 14, { s: 17, b: 1, mono: 1, c: C.hot }); const y0 = y + h * .72, k = h * .66 / 15.5; line(g, x, y0, x + w, y0, 'rgba(255,255,255,.45)', 1); g.strokeStyle = C.in; g.lineWidth = 2; g.beginPath(); for (let s = 0; s <= 2.7; s += .05) { const q = H(s); if (q * k < -h * .28) break; g.lineTo(X(s), y0 - q * k); } g.stroke(); line(g, X(t), y, X(t), y + h, C.hot, 1.5); g.fillStyle = C.hot; g.beginPath(); g.arc(X(t), y0 - Math.max(-5, H(t)) * k, 6, 0, 7); g.fill(); T(g, `t = ${t.toFixed(2)} s`, x + w, y - 14, { a: 'right', s: 16, b: 1, mono: 1 }); T(g, '横軸 時刻　縦軸 高さ　（乱数の中央：初速 38 m/s、仰角 .31 rad）', x, y + h + 18, { s: 12, c: C.off }); T(g, '同じ番号・同じ時刻 → 同じ位置', x, y + h + 38, { s: 13 }); });

    // ───── 8-6 容量。面積＝バイト数 ─────
    const squar = (L, x, y, w, h) => { const o = []; let i = 0, sum = L.reduce((s, q) => s + q[1], 0); while (i < L.length) { const v = w < h, side = v ? w : h, A = w * h / sum; let row = [], s = 0, best = 1e9; for (let j = i; j < L.length; j++) { const a = s + L[j][1], d = a * A / side, worst = Math.max(...[...row, L[j]].map((q) => { const e = q[1] * A / d; return Math.max(d / e, e / d); })); if (row.length && worst > best) break; best = worst; row.push(L[j]); s = a; } const d = s * A / side; let p = 0; for (const q of row) { const e = q[1] * A / d; o.push([q, ...(v ? [x + p, y, e, d] : [x, y + p, d, e])]); p += e; } if (v) { y += d; h -= d; } else { x += d; w -= d; } sum -= s; i += row.length; } return o; };
    const map = (g, hot) => { const k = ease((performance.now() - (once.tm ??= performance.now())) / 2600), w = Math.min(g.w * .56, 860), h = Math.min(SF.h - 24, 440), x = SF.x + 12, y = SF.y + 12; panel(g, x - 12, y - 12, w + 24, h + 24, 'rgba(8,10,13,.55)'); squar(FILES, x, y, w, h).forEach(([[n, b, s, c], a, t, p, q], i) => { const e = ease(k * FILES.length * .6 - i * .55 + .2); if (e <= 0) return; const on = !hot || hot.includes(n); g.globalAlpha = (on ? .93 : .22) * e; g.fillStyle = c; g.fillRect(a + 1.5, t + 1.5, (p - 3), (q - 3) * e); g.globalAlpha = 1; if (hot && on) { g.strokeStyle = C.hot; g.lineWidth = 3; g.strokeRect(a + 1.5, t + 1.5, p - 3, q - 3); } if (p > 84 && q > 34 && e > .7) { T(g, n, a + 10, t + 18, { s: Math.min(19, p / 8), b: 1, c: '#0d0f12' }); if (q > 54) T(g, `${MB(b)} MB`, a + 10, t + 40, { s: Math.min(17, p / 8), b: 1, c: '#0d0f12', mono: 1 }); if (q > 82 && p > 170) T(g, s, a + 10, t + 62, { s: 12, c: '#1d2126' }); } });
      const rx = x + w + 34; if (rx + 230 < g.w) { panel(g, rx - 14, y - 12, 250, FILES.length * 24 + 50); FILES.forEach(([n, b, , c], i) => { const yy = y + 8 + i * 24; g.fillStyle = c; g.fillRect(rx, yy - 6, 12, 12); T(g, n, rx + 20, yy, { s: 13, b: hot?.includes(n), c: hot && !hot.includes(n) ? C.off : C.fg }); T(g, MB(b), rx + 218, yy, { a: 'right', s: 13, mono: 1 }); }); T(g, `合計 ${MB(TOTAL)} MB・${NFILES} 本`, rx, y + 14 + FILES.length * 24, { s: 14, b: 1, c: C.hot }); } };
    kit.on('enter:8-6', () => { once.tm = undefined; }); D('treemap', (g) => map(g)); D('treemapCode', (g) => map(g, ['プログラム', '頭と手']));
    D('base64', (g) => { const x = SF.x + 16, y = SF.y + 34, w = Math.min(640, g.w * .5), L = [['展開後の戦況', 90357732, C.off], ['gzip', 24010781, C.seg[1]], ['base64 にした後（配布の形）', 32015740, C.hot]], k = ease((performance.now() - (once.b6 ??= performance.now())) / 1800); panel(g, x - 16, y - 32, w + 32, 210); T(g, '33 本の戦況の記録（実測）', x, y - 12, { s: 15, b: 1 }); L.forEach(([s, v, c], i) => { const yy = y + 26 + i * 52, e = ease(k * 3 - i * .8), q = v / 90357732 * (w - 110) * e; T(g, s, x, yy - 14, { s: 13 }); g.fillStyle = c; g.fillRect(x, yy, q, 20); if (i === 2 && e > .9) { g.fillStyle = 'rgba(255,90,60,.85)'; const a = 24010781 / 90357732 * (w - 110); g.fillRect(x + a, yy, q - a, 20); T(g, `文字にした分 +${MB(32015740 - 24010781)} MB`, x + q + 90, yy + 10, { s: 13, c: '#ff9a80' }); } T(g, `${MB(v)} MB`, x + q + 10, yy + 10, { s: 14, mono: 1, b: 1 }); }); }); onBeat('8-6', () => { once.b6 = undefined; });

    // ───── 8-7 時刻を飛ばす ─────
    const T0 = 27000, T1 = 61200, sk = { busy: false, log: null, arcs: [] }; const seek = window.__seek; const jump = async (h) => { if (sk.busy || !seek) return; sk.busy = true; const from = kit.sim().t, to = Math.round(h * 1800) * 2, pt = Math.max(T0, 27900 + Math.floor((to - 27900) / 900) * 900), t = performance.now(); try { await seek(to, false); eng.fresh = 1; sk.log = { from, to, ms: performance.now() - t, steps: (to - pt) / 2, pt }; sk.arcs.push({ from, to, t: performance.now() }); G.setPlaying?.(true); } finally { sk.busy = false; } };
    anims.jumpA = (_, k) => fire('ja', k, .18, () => jump(12.5)); anims.jumpB = (_, k) => fire('jb', k, .18, () => jump(10 + 20 / 60)); kit.on('enter:8-7', () => { sk.log = null; sk.arcs.length = 0; once.bv = undefined; });
    D('timeline', (g) => { const x = SF.x + 40, w = SF.w - 80, y = SF.y + 112, X = (t) => x + (t - T0) / (T1 - T0) * w, S = kit.sim(); panel(g, x - 40, SF.y, w + 80, 172); line(g, x, y, x + w, y, 'rgba(255,255,255,.55)', 2); for (let h = 8; h <= 17; h++) { line(g, X(h * 3600), y - 5, X(h * 3600), y + 5, 'rgba(255,255,255,.5)', 1); T(g, `${h}時`, X(h * 3600), y + 36, { a: 'center', s: 12, c: C.off }); } for (let i = 0; i < 33; i++) { const t = 27900 + i * 900, on = sk.log?.pt === t; g.fillStyle = on ? C.hot : C.in; g.fillRect(X(t) - 3, y + (on ? 6 : 9), 6, on ? 14 : 8); }
      for (const a of sk.arcs) { const p = ease((performance.now() - a.t) / 900), b = X(a.from), c = X(a.from + (a.to - a.from) * p); g.strokeStyle = C.hot; g.lineWidth = 2.5; g.beginPath(); g.moveTo(b, y); g.quadraticCurveTo((b + c) / 2, y - 70, c, y); g.stroke(); } if (sk.log) { g.fillStyle = 'rgba(95,196,106,.9)'; g.fillRect(X(sk.log.pt), y - 3, Math.max(2, X(sk.log.to) - X(sk.log.pt)), 6); } const p = X(S.t); g.fillStyle = '#fff'; g.beginPath(); g.arc(p, y, 7, 0, 7); g.fill(); T(g, hhmm(S.t), p, y - 20, { a: 'center', s: 17, b: 1 });
      T(g, sk.busy ? '移動中…' : sk.log ? `${hhmm(sk.log.from)} → ${hhmm(sk.log.to)}　${sk.log.ms.toFixed(0)} ms（実測）　残りの計算 ${sk.log.steps} 歩` : '水色＝配布している記録（15分おき・33点）', x - 20, SF.y + 24, { s: 17, b: 1, c: sk.log ? C.hot : C.in }); T(g, '橙＝読んだ記録　緑＝そこから計算した区間', x + w + 20, SF.y + 24, { a: 'right', s: 12.5, c: C.off }); });
    // 足取りの実物のバイト列を、並べ替えの前と後で画にする
    let bv = null; const gz = async (u8) => typeof CompressionStream === 'undefined' ? null : (await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;
    const buildBytes = () => { const F = kit.sim().footwork?.paths; if (!F) return null; const n = F.length, u = new Uint32Array(F.buffer, F.byteOffset, n), raw = new Uint8Array(F.buffer, F.byteOffset, n * 4).slice(), q = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const d = (u[i] - (i < 4 ? 0 : u[i - 4])) >>> 0; q[i] = d; q[n + i] = d >>> 8; q[2 * n + i] = d >>> 16; q[3 * n + i] = d >>> 24; } const img = (a) => { const w = 1024, h = Math.floor(a.length / w), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), m = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = a[i]; m.data[i * 4] = Math.min(255, v * 1.0); m.data[i * 4 + 1] = Math.min(255, v * .83); m.data[i * 4 + 2] = Math.min(255, 20 + v * .55); m.data[i * 4 + 3] = 255; } x.putImageData(m, 0, 0); return c; }; const o = { a: img(raw), b: img(q), n: n * 4, ga: null, gb: null }; gz(raw).then((v) => { o.ga = v; }); gz(q).then((v) => { o.gb = v; }); return o; };
    D('bytesView', (g) => { if (once.bv === undefined) { once.bv = performance.now(); bv = buildBytes(); } if (!bv) return; const k = ease((performance.now() - once.bv) / 5000), w = Math.min(760, g.w * .6), h = Math.min(170, g.h * .2), x = SF.x + 16, y = SF.y + 34; panel(g, x - 16, y - 34, w + 32, h * 2 + 118); T(g, `生のバイト列　${fmt(bv.n)} B${bv.ga ? ` → gzip ${fmt(bv.ga)} B` : ''}`, x, y - 14, { s: 15, b: 1, c: C.in }); g.imageSmoothingEnabled = false; g.drawImage(bv.a, x, y, w, h); const Y = y + h + 40; T(g, `差分 + バイトの並べ替え${bv.gb ? ` → gzip ${fmt(bv.gb)} B` : ''}`, x, Y - 16, { s: 15, b: 1, c: C.hot }); g.drawImage(bv.b, 0, 0, bv.b.width, bv.b.height * k, x, Y, w, h * k); ['下位', '', '', '上位'].forEach((s, i) => { if (k > (i + .8) / 4) { line(g, x, Y + h * i / 4, x + w, Y + h * i / 4, 'rgba(255,255,255,.5)', 1); txt(g, `バイト ${i}${s ? '（' + s + '）' : ''}`, x + w - 8, Y + h * (i + .5) / 4, { a: 'right', s: 12 }); } }); T(g, 'いまの戦況の足取りから、その場で作った画', x, Y + h + 20, { s: 12, c: '#c5cad0' }); });

    // ───── 8-8 テクスチャの出自と VRAM ─────
    const card = (g, x, y, w, h, tx, name, sub, c, opt) => { panel(g, x - 6, y - 6, w + 12, h + 52); if (tx?.isTexture || typeof tx === 'string') TX(g, tx, box(x, y, w, h), opt); else if (tx) { g.imageSmoothingEnabled = true; g.drawImage(tx, x, y, w, h); } g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(x, y, w, h); T(g, name, x, y + h + 15, { s: 13.5, b: 1 }); T(g, sub, x, y + h + 33, { s: 11, mono: 1, c }); };
    const sheet = (g, L, c, title) => { const n = L.length, k = performance.now() / 1000, w = Math.min(230, SF.w / n - 18), h = w * .66, x0 = SF.x + (SF.w - n * (w + 18) + 18) / 2, y = SF.y + 42, hot = Math.floor(k * .55) % n; panel(g, x0 - 6, SF.y, 230, 28); T(g, title, x0 + 4, SF.y + 14, { s: 16, b: 1, c }); L.forEach(([tx, a, b, o], i) => { const z = i === hot ? 1.06 : 1; card(g, x0 + i * (w + 18) - w * (z - 1) / 2, y - h * (z - 1) / 2, w * z, h * z, typeof tx === 'function' ? tx() : tx, a, b, i === hot ? C.hot : c, o); }); };
    const dim = (t) => t?.image ? `${t.image.width}×${t.image.height}${t.image.depth > 1 ? '×' + t.image.depth : ''}` : '';
    let treeThumb = null; const thumb = () => { if (!treeThumb && W.treeImg) { treeThumb = document.createElement('canvas'); treeThumb.width = 670; treeThumb.height = 428; const x = treeThumb.getContext('2d'); x.drawImage(W.treeImg, 0, 0, 670, 428); } return treeThumb; };
    D('texImages', (g) => sheet(g, [[TU.tMap.value, '地表の色', 'JPEG 4020×2571'], [TU.tMask.value, '材質マスク', 'PNG 4020×2571'], [TU.tLevee.value, '畦までの距離', 'PNG 4020×2571'], [TU.tWater.value, '川までの距離', 'PNG 4020×2571'], [TU.tGrain.value, '地面の質感', 'JPEG 1024×1024'], [thumb(), '木の色分け', 'CPU だけで使う']], C.in, '画像ファイルから'));
    const imp = () => W.treeMesh?.find((t) => t.l === 1)?.m.material.uniforms; const leaf = () => W.treeMesh?.find((t) => t.l === 0)?.m.material.uniforms.tLeaf?.value;
    D('texBaked', (g) => sheet(g, [[TU.tCrest.value, '家紋', `canvas ${dim(TU.tCrest.value)}`], [leaf(), '葉と小枝', `canvas ${dim(leaf())}`], [imp()?.tImpA.value, '木の板：明るさ', `GPU 焼き込み ${dim(imp()?.tImpA.value)}`], [imp()?.tImpB.value, '木の板：法線・奥行き', `GPU 焼き込み ${dim(imp()?.tImpB.value)}`], [noiseSlice(), '3D ノイズの一断面', 'CPU 計算 64×64×64']], '#c9a0ff', '起動時に作る'));
    let ns = null, nsk = -1; function noiseSlice() { const t = U.uNoise.value, d = t?.image?.data; if (!d) return null; const z = Math.floor(performance.now() / 120) % 64; if (z === nsk) return ns; nsk = z; ns ??= Object.assign(document.createElement('canvas'), { width: 64, height: 64 }); const x = ns.getContext('2d'), m = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const o = (z * 4096 + i) * 4; m.data[i * 4] = d[o]; m.data[i * 4 + 1] = d[o + 1]; m.data[i * 4 + 2] = d[o + 2]; m.data[i * 4 + 3] = 255; } x.putImageData(m, 0, 0); return ns; }
    const treeTex = () => imp()?.tTree.value;
    D('texData', (g) => sheet(g, [['tbClip', '動き（骨の四元数と位置）', `RGBA32F ${dim(TU.tClip.value)}`], ['tbTree', '木の一覧', `RGBA32F ${dim(treeTex())}`], ['tbInst', '兵の持ち場', `RGBA32F ${dim(TU.tInst.value)}`], ['tbCohort', '組の状態 ← 毎フレーム', `RGBA32F ${dim(TU.cohortMap?.value)}`], ['tbPose', '兵の姿勢 ← 毎フレーム', `RGBA32F ${dim(TU.tP0.value)}`]], C.seg[1], '数値の表（data texture）'));
    // 形式と大きさから計算する。mip は 4/3
    const BPP = { [T3.UnsignedByteType]: 4, [T3.HalfFloatType]: 8, [T3.FloatType]: 16 }, bytes = (t, w, h, d = 1) => { if (!t || !t.isDepthTexture && !R.properties.get(t).__webglTexture) return 0; const c = t.format === T3.RedFormat || t.format === T3.DepthFormat ? 1 / 4 : t.format === T3.RGFormat ? 1 / 2 : 1; w ??= t.image.width; h ??= t.image.height; const m = t.generateMipmaps && t.minFilter !== T3.LinearFilter && t.minFilter !== T3.NearestFilter; return w * h * (t.image?.depth > 1 ? t.image.depth : d) * (t.isDepthTexture ? 4 : BPP[t.type] * c) * (m ? 4 / 3 : 1); };
    const vram = () => { const b = eng.b, S = eng.shRT, one = (t) => bytes(t.texture, t.width, t.height), im = imp(); return [['影 CSM 4段（深度＋付属の R8）', S.reduce((s, t) => s + t.width * t.height * 5, 0), C.seg[0]], ['画面のバッファ', b.w * b.h * 24 + [b.ao, b.vol, b.hdr, ...b.hist, b.dof, b.mb, ...b.mips, ...b.ups].reduce((s, t) => s + one(t), 0), C.hot], ['地表の画像 5枚', [TU.tMap, TU.tMask, TU.tLevee, TU.tWater, TU.tGrain].reduce((s, t) => s + bytes(t.value), 0), C.in], ['木の板・葉・家紋', bytes(im?.tImpA.value) * (im?.tImpA.value?.generateMipmaps ? 1 : 4 / 3) + bytes(im?.tImpB.value) * (im?.tImpB.value?.generateMipmaps ? 1 : 4 / 3) + bytes(leaf()) + bytes(TU.tCrest.value), '#c9a0ff'], ['兵の姿勢（3枚×2）', bytes(TU.tP0.value) * 6, C.seg[1]], ['木・動き・兵の表', bytes(treeTex()) + bytes(TU.tClip.value) + bytes(TU.tInst.value), '#8fd9a0'], ['硝煙・遠景の影・踏み跡', one(eng.smokeRT) + bytes(U.tCs.value) + bytes(U.tTr.value), '#b8b1a4'], ['3D ノイズ・標高・空', bytes(U.uNoise.value) + bytes(TU.uDem.value) + bytes(U.uTerr.value) + one(eng.sky), '#9aa3ad']].sort((a, b) => b[1] - a[1]); };
    D('vram', (g) => { const L = vram(), x = SF.x + 16, y = SF.y + 34, w = Math.min(700, g.w * .54), mx = L[0][1], sum = L.reduce((s, q) => s + q[1], 0), k = ease((performance.now() - (once.vr ??= performance.now())) / 1800); panel(g, x - 16, y - 32, w + 32, L.length * 30 + 66); T(g, `テクスチャと描画先　合計 ${(sum / 1048576).toFixed(0)} MiB`, x, y - 10, { s: 18, b: 1, c: C.hot }); L.forEach(([s, v, c], i) => { const yy = y + 22 + i * 30, q = v / mx * (w - 330) * ease(k * 3 - i * .2); T(g, s, x, yy, { s: 13 }); g.fillStyle = c; g.fillRect(x + 236, yy - 8, q, 16); T(g, `${(v / 1048576).toFixed(1)} MiB`, x + 244 + q, yy, { s: 12.5, mono: 1 }); }); T(g, `いまの画質：影 ${eng.shRT[0].width}²、描画 ${eng.b.w}×${eng.b.h}`, x, y + 24 + L.length * 30, { s: 12, c: C.off }); }); kit.on('enter:8-8', () => { once.vr = undefined; }); onBeat('8-8', () => { once.vr = undefined; });

    // ───── 8-9 旗 ─────
    D('crest', (g) => { const t = TU.tCrest.value, h = Math.min(500, SF.h - 80), w = h * t.image.width / t.image.height, x = SF.r - w - 14, y = SF.y + 34, n = TU.uCrestN.value, i = Math.floor(performance.now() / 700) % (n.x * n.y); panel(g, x - 14, y - 34, w + 28, h + 72); T(g, '家紋のアトラス（canvas で描いた実物）', x, y - 16, { s: 14, b: 1, c: C.in }); g.drawImage(t.image, x, y, w, h); g.strokeStyle = C.hot; g.lineWidth = 3; g.strokeRect(x + i % n.x * w / n.x, y + Math.floor(i / n.x) * h / n.y, w / n.x, h / n.y); T(g, `${t.image.width}×${t.image.height}　1マス 256×384`, x, y + h + 18, { s: 12, mono: 1 }); });
    const mixCv = document.createElement('canvas'); mixCv.width = 256; mixCv.height = 384; const PAL = [['#2f3a66', '#f3efe4'], ['#e9e4d6', '#1a1a1c'], ['#8e2b22', '#f0c419'], ['#24523c', '#f3efe4']];
    D('crestMix', (g) => { const t = TU.tCrest.value.image, n = TU.uCrestN.value, s = performance.now() / 1600, i = Math.floor(s / 4) % Math.max(1, n.x * n.y - 6), [a, b] = PAL[Math.floor(s) % 4], x = mixCv.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(t, i % n.x * 256, Math.floor(i / n.x) * 384, 256, 384, 0, 0, 256, 384); const d = x.getImageData(0, 0, 256, 384), hx = (c) => [1, 3, 5].map((q) => parseInt(c.slice(q, q + 2), 16)), A = hx(a), B = hx(b); for (let q = 0; q < d.data.length; q += 4) { const m = d.data[q] / 255; for (let c = 0; c < 3; c++) d.data[q + c] = A[c] + (B[c] - A[c]) * m; d.data[q + 3] = 255; } x.putImageData(d, 0, 0); const w = 120, h = 180, X = SF.r - 530, Y = SF.y + 36; panel(g, X - 20, Y - 36, 550, h + 84); T(g, 'mix( 地色, 紋の色, アトラスの赤 )', X, Y - 16, { s: 16, b: 1, mono: 1, c: C.hot }); g.fillStyle = a; g.fillRect(X, Y, w, h); g.fillStyle = b; g.fillRect(X + 135, Y, w, h); g.drawImage(t, i % n.x * 256, Math.floor(i / n.x) * 384, 256, 384, X + 270, Y, w, h); g.drawImage(mixCv, X + 405, Y, w, h); ['地色', '紋の色', '形（重み）', '結果'].forEach((q, j) => { g.strokeStyle = j === 3 ? C.hot : 'rgba(255,255,255,.4)'; g.lineWidth = j === 3 ? 3 : 1; g.strokeRect(X + j * 135, Y, w, h); T(g, q, X + j * 135 + w / 2, Y + h + 18, { a: 'center', s: 14, b: j === 3 }); }); T(g, '色は説明用の組み合わせ。本編では部隊の表から引く', X, Y + h + 40, { s: 11.5, c: C.off }); });
    kit.knob('flagAll', { label: '全員に旗を持たせる', bool: true, get: () => TU.uFlag.value > 1.5, set: (v) => { TU.uFlag.value = v ? 2 : 1; } });

    // ───── 8-10 木 ─────
    const TC = ['#4d9e6a', '#9bc46a', '#e0b04c', '#e06a4a'], TN = ['杉', '松', '広葉', 'もみじ'], dots = { m: null }, hideTrees = (v) => { for (const t of W.treeMesh ?? []) t.m.layers.set(v ? 31 : 0); };
    anims.treeDots = (_, k) => { if (!dots.m) { const D = W.treeData, n = W.treeCount, P = new Float32Array(n * 3), Q = new Float32Array(n * 3), c = new T3.Color(); let j = 0; for (let i = 0; i < n; i++) { const o = i * 8; if (!D[o + 3]) continue; P.set([D[o], D[o + 1] + 3, D[o + 2]], j * 3); c.set(TC[D[o + 7]]); Q.set([c.r * 3.4, c.g * 3.4, c.b * 3.4], j * 3); j++; } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(P, 3)); g.setAttribute('color', new T3.BufferAttribute(Q, 3)); dots.n = j; dots.m = new T3.Points(g, new T3.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, toneMapped: false })); dots.m.frustumCulled = false; kit.add(dots.m); hideTrees(true); } dots.m.visible = k < .86; hideTrees(k < .86); };
    const offDots = () => { if (dots.m) { kit.remove(dots.m); dots.m.geometry.dispose(); dots.m.material.dispose(); dots.m = null; } hideTrees(false); }; kit.on('leave:8-10', offDots); onBeat('8-10', (i) => { if (i !== 2) offDots(); });
    D('treeLegend', (g) => { panel(g, SF.x, SF.y, 330, 62); T(g, '植えた位置　点1つ＝木1本', SF.x + 16, SF.y + 20, { s: 15, b: 1, c: C.hot }); TN.forEach((s, i) => { g.fillStyle = TC[i]; g.fillRect(SF.x + 16 + i * 76, SF.y + 38, 12, 12); T(g, s, SF.x + 34 + i * 76, SF.y + 44, { s: 13 }); }); });
    D('treeMap', (g) => { const c = thumb(); if (!c) return; const w = Math.min(560, g.w * .42), h = w * 428 / 670, x = SF.r - w - 14, y = SF.y + 34, I = U.uTerrInfo.value, q = G.camera.position, d = new T3.Vector3(); G.camera.getWorldDirection(d); panel(g, x - 14, y - 34, w + 28, h + 72); T(g, '木の色分け（元の PNG）', x, y - 16, { s: 14, b: 1, c: C.in }); g.drawImage(c, x, y, w, h); const px = x + (q.x / I.x + .5) * w, py = y + (q.z / I.y + .5) * h, a = Math.atan2(d.z, d.x), f = Math.atan(Math.tan(G.camera.fov * Math.PI / 360) * G.camera.aspect), r = 90; g.fillStyle = 'rgba(255,165,61,.35)'; g.beginPath(); g.moveTo(px, py); g.arc(px, py, r, a - f, a + f); g.closePath(); g.fill(); g.fillStyle = C.hot; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill(); T(g, '4020×2571・2bit　橙＝いまのカメラと視野', x, y + h + 18, { s: 12 }); });
    D('treeData', (g) => { const D = W.treeData; if (!D) return; let b = -1, bd = 1e9; const c = G.camera.position, d = new T3.Vector3(); G.camera.getWorldDirection(d); const X = c.x + d.x * 170, Z = c.z + d.z * 170; for (const q of W.chunks) { if (Math.hypot(q.c.x - X, q.c.z - Z) > 200) continue; for (let i = q.s; i < q.s + q.n; i++) { const e = Math.hypot(D[i * 8] - X, D[i * 8 + 2] - Z); if (D[i * 8 + 3] && e < bd) { bd = e; b = i; } } } if (b < 0) return; const o = b * 8, p = kit.project(D[o], D[o + 1] + 6, D[o + 2]), x = SF.x + 16, y = SF.y + 34, col = D[o + 6], rgb = [col % 256, Math.floor(col / 256) % 256, Math.floor(col / 65536)]; panel(g, x - 16, y - 32, 480, 176); T(g, `第 ${fmt(b)} 番の木`, x, y - 10, { s: 17, b: 1, c: C.hot }); const L = [['x', D[o].toFixed(1)], ['y', D[o + 1].toFixed(1)], ['z', D[o + 2].toFixed(1)], ['大きさ', D[o + 3].toFixed(2)], ['向き', D[o + 4].toFixed(2)], ['縦', D[o + 5].toFixed(2)], ['色', String(col)], ['樹種', TN[D[o + 7]]]]; L.forEach(([s, v], i) => { const a = x + (i % 4) * 112, e = y + 14 + (i >> 2) * 54; g.fillStyle = i < 4 ? 'rgba(111,211,255,.22)' : 'rgba(255,165,61,.22)'; g.fillRect(a, e, 106, 44); T(g, s, a + 8, e + 13, { s: 11.5, c: C.off }); T(g, v, a + 8, e + 31, { s: 14, mono: 1, b: 1 }); if (i === 6) { g.fillStyle = `rgb(${rgb.map((q) => Math.round(q)).join()})`; g.fillRect(a + 84, e + 6, 16, 14); } }); T(g, `表の大きさ ${(W.treeData.byteLength / 1048576).toFixed(1)} MiB`, x, y + 130, { s: 13 }); if (p.on) { line(g, x + 464, y + 60, p.x, p.y, C.hot, 2); g.strokeStyle = C.hot; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 16, 0, 7); g.stroke(); } });
  },
};
