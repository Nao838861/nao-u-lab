// 巻0 1フレームの解剖。画は本編のバッファそのもの、数値は動いている値から取る。
const SPOT = [-2511, -219]; // 激戦の中ほど
const C = { in: '#6fd3ff', hot: '#ffae42', off: '#8d8a82', fg: '#f4f1ea', bg: 'rgba(8,10,13,.74)', seg: ['#ff5b45', '#5fd06a', '#5b8cff', '#ffd84d'] };
let SF = { x: 40, y: 118, w: 1180, h: 400 }; // 図を置いてよい範囲。描くたびに土台から取り直す
const box = (x, y, w, h) => Object.assign([x, y, w, h], { x, y, w, h });
const ease = (k) => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const txt = (g, s, x, y, o = {}) => { g.font = `${o.b ? 700 : 500} ${o.s ?? 14}px ${o.mono ? 'ui-monospace,Consolas,monospace' : '"Noto Sans JP","Yu Gothic UI",sans-serif'}`; g.textAlign = o.a ?? 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.65)'; if (!o.plain) g.strokeText(s, x, y); g.fillStyle = o.c ?? C.fg; g.fillText(s, x, y); };
const panel = (g, x, y, w, h, c = C.bg) => { g.fillStyle = c; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 8) : g.rect(x, y, w, h); g.fill(); };
const fmt = (n) => Math.round(n).toLocaleString('en-US');
// 画面の左上に、いま見ている層の名前・形式・解像度を出す札
const tag = (g, title, sub, c = C.hot) => { g.font = '700 20px "Noto Sans JP",sans-serif'; const w = Math.max(g.measureText(title).width, (g.font = '500 13px ui-monospace,Consolas,monospace', g.measureText(sub).width)) + 34; const { x, y } = SF; panel(g, x, y, w, 62); g.fillStyle = c; g.fillRect(x, y, 5, 62); txt(g, title, x + 18, y + 21, { s: 20, b: 1, plain: 1 }); txt(g, sub, x + 18, y + 46, { s: 13, mono: 1, c: C.in, plain: 1 }); };

// 1フレームのパスの並び。[名前, 書き先, kit.gpu の名前の候補]
const FLOW = [
  ['姿勢', 'tPose', '1人1テクセル'], ['影', 'csm', 'CSM 4段'], ['硝煙', 'smokeMap', '密度マップ'], ['G-buffer', 'gAlbedo', 'MRT 3枚+深度'], ['AO', 'aoOnly', 'half-res'],
  ['霧・雲', 'volOnly', 'レイマーチ'], ['ライティング', 'hdrOnly', '合成'], ['TAA', 'histOnly', '積算'], ['ブルーム', 'bloomOnly', '6段'], ['仕上げ', 'final', '表示'],
];

export default {
  id: 0, title: '1フレームの解剖', lead: '完成した一枚を、作られた順にほどいて、もう一度組み立てる。',
  chapters: [
    {
      id: '0-1', title: '一枚の画を、板に分ける',
      question: 'この一枚は、何をどの順に描いてできている？',
      answer: '影と密度の下ごしらえ → G-buffer → AO と霧 → ライティング → 後段。画面に出るのは最後の一枚だけ。',
      scene: { t: 10.3334, at: SPOT, cam: [18, 7, 40], look: [0, 1.5, 0], fov: 38, play: true, rate: 1.4, weather: null },
      beats: [
        { lead: '完成した一枚。ここから、ほどいていく', text: 'three.js の標準レンダラーは使わず、WebGL2 の上に組んだ自前の遅延シェーディングで描いている。three.js が受け持つのは、行列・バッファ・描画呼び出しの管理まで。', sec: 6, cam: [8, 4.2, 30], look: [0, 1.6, 0], ease: 'inout' },
        { lead: '画面の裏には、8枚の途中の画がある', text: '奥から手前へ、作られる順に並べた。どの板も同じ時刻・同じ画角で、いまも毎フレーム描き直している実物。橙の枠が、いま描いている一枚。最後に全部が重なって、画面になる。', sec: 28, cam: [14, 6, 34], look: [0, 1.6, 0], ease: 'inout', draw: 'explode' },
        { lead: 'カメラから見る前に、影と煙を用意する', text: '先に描くのは、大気の LUT 256×192、CSM 4段の深度、上から見た硝煙の密度マップ 2048×1306。画面の解像度によらない下ごしらえで、LUT は太陽が動いた時だけ描き直す。', sec: 11, cam: [2, 9, 34], look: [0, 1, 0], ease: 'inout',
          show: { stack: ['skyLut', 'csm', 'smokeMap', 'tPose'], mode: 'grid', sec: 10, label: ['大気の LUT', 'CSM 4段の深度', '硝煙の密度', '兵の姿勢'] } },
        { lead: '形だけを先に書き、光は後で一度だけ', text: 'G-buffer に材質と形を書き、そこから AO、霧、ライティングへ進む。重い PCSS の影と GGX の計算は、最後に見えていた画素で一度ずつで済む。', sec: 11, cam: [-10, 5, 32], look: [0, 1.4, 0], ease: 'inout',
          show: { stack: ['gAlbedo', 'aoOnly', 'volOnly', 'hdrOnly', 'final'], mode: 'wipe', sec: 10, label: ['G-buffer', 'AO', '体積霧', 'ライティング', '完成画'] } },
        { lead: '受け渡しは、この順番', text: '上の小窓は、いま動いている実物のバッファ。左から右へ、前のパスの出力が次のパスの入力になる。TAA だけは、前のフレームの自分の出力も読む。', sec: 13, cam: [-16, 6.5, 38], look: [0, 1.5, 0], ease: 'inout', draw: 'flow' },
      ],
      numbers: [['描画の解像度', '画面 × pixelRatio × scale', 'engine.js resize()'], ['大気の LUT', '256×192 RGBA16F', 'engine.js Engine()'], ['硝煙の密度', '2048×1306 RGBA16F', 'engine.js smokeRT'], ['影', '4段（最高 4096²、高 2048²）', 'PRESETS_Q.*.shadow'], ['影の更新間隔', '1／1／2／10 フレーム', 'fitCascades()']],
      code: { file: 'engine.js', title: 'render()：1フレームの順番', text: `this.updateSky(U.uSunDir.value, this.haze ?? 1); this.fitCascades(cam, …);
r.setRenderTarget(this.smokeRT); … r.render(this.splat, this.smokeCam);
this.setCam(cam, b.w, b.h, this.view === 0 || this.view === 5);   // jitter
r.setRenderTarget(b.gb); r.clear(); r.render(this.scene, cam);
this.shade(b, cam);            // ao → vol → light → fx（半透明）
p.taa.run(r, h1);
if (Q.contact && …) p.mb.run(r, b.mb);
if (Q.dof && this.dofK > .01) p.dof.run(r, b.dof);
… r.render(this.late, cam);    // ぼけの後に重ねる物（飛ぶ矢など）
this.post(b, src, dt, null);   // down×6 → expo → up×5 → final` },
      refs: [],
      limits: '遅延シェーディングなので、不透明の物は1画素に1層しか持てない。草と葉の透過は「裏から漏れる光の量」を G-buffer の1チャンネルに書く近似で、煙や火花など本物の半透明はライティングの後に前方描画で重ねる。MSAA も使えず、輪郭はすべて TAA に任せている。',
    },
    {
      id: '0-2', title: 'G-buffer：1画素24バイトの設計図',
      question: 'ライティングに要る情報を、1画素にどう詰める？',
      answer: 'RGBA8 を1枚、RGBA16F を2枚、深度を1枚。albedo は平方根で、材質の種類は roughness の整数部に詰める。',
      scene: { t: 10.3334, at: SPOT, cam: [6, 3, 15], look: [0, 1.3, 0], fov: 38, play: true, rate: .4, weather: null },
      beats: [
        { lead: '光を当てる前の、素の色', text: 'RT0 の RGB は √albedo。8bit のままだと暗い甲冑の階調が割れるので、平方根で書いて読む側で2乗する。alpha は metalness。', sec: 10, cam: [2, 2.4, 13], look: [0, 1.3, 0], ease: 'inout', show: { pass: 'gAlbedo', split: .5, label: ['完成画', 'albedo（RT0.rgb）'] }, draw: 'tagAlbedo' },
        { lead: '面の向きを、色で見る', text: 'RT1 の RGB は world space の法線を half のまま持つ。octahedral で2成分に縮めれば1枚を小さくできるが、復号の計算を増やすより、そのまま読む方を選んだ。', sec: 10, cam: [-2, 2.2, 12], look: [0, 1.3, 0], ease: 'inout', show: { pass: 'gNormal', split: .5, label: ['完成画', '法線（RT1.rgb）'] }, draw: 'tagNormal' },
        { lead: '同じ1チャンネルに、粗さと材質の種類', text: 'RT1 の alpha は roughness + 2×種類。種類は 0 標準、1 葉、2 肌、3 漆、4 絹と布。roughness は必ず1未満で書くので、整数部を割って取り出せる。', sec: 12, cam: [-1, 2.6, 12], look: [.5, 1.3, 0], ease: 'inout', show: { stack: ['gRough', 'gClass'], mode: 'wipe', sec: 11, label: ['roughness', '材質の種類'] }, draw: 'legendClass' },
        { lead: '1フレームで、どこへ動いたか', text: 'RT2 の RG は動きベクトル。兵は前フレームの姿勢を GPU に残してあり、手足の振りも正しい向きで出る。残りの2つは、透過と自発光。', sec: 11, cam: [2, 2.8, 12], look: [1, 1.3, 0], ease: 'inout', show: { pass: 'gMotion', split: .45, label: ['完成画', '動きベクトル（RT2.rg）'] }, draw: 'tagMotion' },
        { lead: '位置は書かない。深度から戻す', text: '深度は D32F。world position は uInvVP を掛けて復元する。near は地面までの距離に合わせて 0.25〜60m の間で動かし、60km 先の far までの精度を保つ。', sec: 10, cam: [5, 3.6, 15], look: [1, 1.3, 0], ease: 'inout', show: { pass: 'gDepth', split: .4, label: ['完成画', '深度（対数で表示）'] }, draw: 'tagDepth' },
        { lead: '全部で、1画素24バイト', text: '4 + 8 + 8 + 4 バイト。画面全体の大きさは、いまの描画解像度から数えて右に出している。最後に、この4枚だけを読んで光を計算する。', sec: 9, cam: [7, 3.4, 17], look: [1, 1.4, 0], ease: 'inout', big: ['24', 'バイト／画素'], show: { stack: ['gAlbedo', 'gNormal', 'gMotion', 'gDepth', 'final'], mode: 'slit', sec: 8, label: ['albedo', '法線', '動き', '深度', '完成画'] }, draw: 'bytes' },
      ],
      numbers: [['RT0', 'RGBA8：√albedo, metal', 'engine.js gbuf()'], ['RT1', 'RGBA16F：法線, roughness+2×種類', 'engine.js gbuf()'], ['RT2', 'RGBA16F：動き xy, 透過, 自発光', 'engine.js gbuf()'], ['深度', 'D32F（DepthTexture FloatType）', 'engine.js makeGB()'], ['near', 'clamp(地面までの距離×0.12, 0.25, 60)', 'engine.js render()']],
      code: { file: 'engine.js', title: 'gbuf()：全マテリアル共通の書き出し', text: `void gbuf(vec3 alb,vec3 n,float rough,float metal,float trans,float emis){
  o0=vec4(sqrt(clamp(alb,0.,1.)),metal); o1=vec4(n,rough);
  o2=vec4((vCur.xy/vCur.w-vPrv.xy/vPrv.w)*.5,trans,emis);
}
// 書く側（troops.js）  gbuf(c,n,min(ro,.99)+2.*cls,me,tr,0.);
// 読む側（LIGHT_FS）
int cls=int(b.w*.5); bool leaf=cls==1,skin=cls==2,uru=cls==3,silk=cls==4;
float ro=max(b.w-2.*float(cls),.04);` },
      refs: [],
      limits: '法線の half×3 は太い。octahedral 16bit×2 にすれば RT1 を半分にできる。漆では透過のチャンネルを clear coat の強さとして使い回しているので、「漆で、かつ透ける」材質は書けない。',
    },
    {
      id: '0-3', title: '光を、一つずつ足す',
      question: '同じ設計図から、どうやってこの空気になる？',
      answer: '直接光 → 影 → 環境光 → AO → 映り込み → 霧。一つずつ足すと、どれが何を担っているかが分かる。',
      scene: { t: 10.3334, at: SPOT, cam: [-14, 5, 28], look: [0, 1.2, 0], fov: 38, play: true, rate: .6, weather: null },
      beats: [
        { lead: '太陽だけ。影も空もない', text: 'GGX + Schlick の直接光だけを当てた状態。影を引いていないので、鎧の下も草の根元も同じ明るさになる。この先は露出を固定し、左が足す前、右が足した後。', sec: 9, cam: [-10, 4.2, 25], look: [0, 1.2, 0], ease: 'inout', draw: 'addBar' },
        { lead: '影を足すと、地面に立つ', text: 'CSM 4段を PCSS で引き、近くは contact shadow、遠くの兵は点で描いた影マップが補う。雲の影も、ここで同じ項に掛ける。', sec: 9, cam: [-6, 3.8, 23], look: [0, 1.2, 0], ease: 'inout', show: { pass: 'variant:st2', split: .5, label: ['直接光だけ', '＋影'] }, draw: 'addBar', focus: 'feet' },
        { lead: '空の光で、影の中が見えてくる', text: '大気の LUT を法線の向きに4点引いて足し、下を向く面は地面の照り返しへ寄せる。SH への射影も、プローブも持たない。', sec: 9, cam: [-2, 3.4, 21], look: [0, 1.2, 0], ease: 'inout', show: { pass: 'variant:st3', split: .5, label: ['影まで', '＋環境光'] }, draw: 'addBar' },
        { lead: '隙間を暗くして、重なりを出す', text: 'AO は環境光にだけ掛ける。拡散には albedo を使った多重反射の近似、鏡面には ao²。直接光には掛けない。', sec: 9, cam: [2, 3.2, 20], look: [0, 1.2, 0], ease: 'inout', show: { pass: 'variant:st4', split: .5, label: ['環境光まで', '＋AO'] }, draw: 'addBar' },
        { lead: '霧が、距離を作る', text: '左は映り込みまで足した画。右は、half-res で積分した霧を、深度の近い画素だけから引き伸ばして重ねた画。式は c×T + L。T が透過率、L が途中で散乱して届いた光。', sec: 10, cam: [7, 4, 25], look: [0, 1.3, 0], ease: 'inout', show: { pass: 'variant:st6', split: .5, label: ['映り込みまで', '＋霧（全部）'] }, draw: 'addBar' },
        { lead: '全部入り', text: 'この合成は全画面の1パス。6つの光を別々のパスに分けていないのは、G-buffer を読む回数を1度で済ませるため。', sec: 7, cam: [12, 7, 36], look: [0, 1.4, 0], ease: 'inout' },
      ],
      numbers: [['PCSS', '遮蔽探索 6 + 本数 4／8／12／20', 'PRESETS_Q.*.taps'], ['contact shadow', '0／8／12／20 step', 'PRESETS_Q.*.contact'], ['環境光', 'LUT を4方向 + 地面色', 'engine.js skyAmb()'], ['篝火', '最大12灯、30m で打ち切り', 'engine.js LIGHT_FS']],
      code: { file: 'engine.js', title: 'ライティングの足し算（LIGHT_FS から抜粋）', text: `c=dif/PI*uSunCol*sh*wrap*su;                          // 拡散
c+=min(D*G,30.)*F*uSunCol*sh*max(nl,0.)*su*…;          // 鏡面 GGX
vec3 aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6);
c+=dif*am*aoc;                                         // 環境光×AO
c+=env*eb*mix(ao*ao,1.,…)*(1.-ro*.75);                 // 映り込み×ao²
vec4 v=upVol(vUv,z); … c=c*v.a+v.rgb;                  // 霧` },
      refs: [],
      limits: 'AO も環境光も画面の中の情報と空の LUT だけで決まる。赤備えの赤が隣の兵へ照り返すような間接光は出ない。',
    },
    {
      id: '0-4', title: '後段：ざらつきを、映像に変える',
      question: 'ノイズだらけの HDR 画像を、どうやって完成画にする？',
      answer: 'TAA が16フレーム分の標本を混ぜ、動きぼけ・ピント・ブルーム・露出・トーンマップの順に仕上げる。',
      scene: { t: 10.3334, at: SPOT, cam: [3, 2.4, 14], look: [0, 1.4, 0], fov: 32, play: true, rate: .5, weather: null, dof: 0 },
      beats: [
        { lead: '混ぜる前は、ざらざら', text: '影も AO も霧も、1画素の標本を少なくして乱数で散らしている。左は TAA あり、右は履歴を捨てた生の画。輪郭のギザギザも、そのまま見える。', sec: 11, cam: [0, 2.2, 11], look: [0, 1.4, 0], ease: 'inout', show: { pass: 'variant:taaOff', split: .5, label: ['TAA あり', 'TAA なし'] }, draw: 'tagTaa' },
        { lead: '過去の画を、動きに沿って重ねる', text: 'Halton 列で1画素の中を16点ずらし、動きベクトルで前フレームの同じ場所を引く。近傍3×3の平均±1.25σ から外れた色は、YCoCg で箱の面まで戻す。', sec: 11, cam: [-3, 2.4, 12], look: [0, 1.4, 0], ease: 'inout', show: { stack: ['hdrOnly', 'histOnly'], mode: 'slit', sec: 10, label: ['TAA の前', 'TAA の後'] }, draw: 'jitter' },
        { lead: '明るい所は、にじむ', text: '1/2 ずつ6段縮め、9点で広げながら足し戻す。閾値は設けず、完成画に 7.5% 混ぜるだけ。初段だけ輝度で重みを割り、点滅を抑える。', sec: 10, cam: [-6, 3, 15], look: [0, 1.6, 0], ease: 'inout', show: { pass: 'bloomOnly', split: .5, label: ['完成画', 'ブルームの和'] }, draw: 'mips' },
        { lead: '目が慣れるように、明るさが決まる', text: '1/32 の画を8×8点で測り、対数平均から露出を出す。中心ほど重く、1−exp(−1.6·dt) で追いかける。最後に ACES で表示の範囲へ収める。', sec: 11, cam: [-2, 4, 20], look: [0, 3, 0], ease: 'inout', show: { stack: ['hdrOnly', 'variant:noTone', 'final'], mode: 'wipe', sec: 10, label: ['HDR（固定露出）', 'トーンマップ前', '完成画'] }, draw: 'meter' },
      ],
      numbers: [['jitter', 'Halton(2,3) 16点', 'engine.js setCam()'], ['分散クリップ', 'γ = 1.25', 'engine.js TAA_FS'], ['混合率', '8.5%（静止 4.5%、速い画素 22%）', 'engine.js render()'], ['ブルーム', '6段、混合 .075', 'engine.js post()'], ['露出の追従', '1−exp(−1.6 dt)', 'engine.js post()']],
      code: { file: 'engine.js', title: 'TAA：分散クリップと混合', text: `m1/=9.; m2=sqrt(max(m2/9.-m1*m1,0.));
vec3 h=yc(tm(hist(pu))); float g=1.25;
vec3 lo=m1-m2*g,hi=m1+m2*g,ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,a=abs(v/ex);
float ma=max(a.x,max(a.y,a.z)); if(ma>1.) h=ce+v/ma;
float sp=length(mo*uRes);
o=vec4(itm(rgb(mix(h,c,mix(uAlpha,.22,sat(sp/24.))))),1.);` },
      refs: [],
      limits: 'AO・影・霧のノイズを専用のフィルターで消さず、TAA 一つに任せている。隠れていた所が見えた直後の数フレームはざらつきが残る。各段の詳しい話は巻7。',
    },
    {
      id: '0-5', title: '時間はどこへ行くか',
      question: '1フレームの GPU 時間は、どのパスが使っている？',
      answer: '画角で主役が入れ替わる。この機械で、いま測っている値を棒で出す。',
      scene: { t: 10.3334, at: SPOT, cam: [30, 60, 95], look: [0, 0, 0], fov: 38, play: true, rate: 2, weather: null },
      beats: [
        { lead: 'いま、この画に掛かっている時間', text: '左の棒は、各パスを EXT_disjoint_timer_query_webgl2 で囲んだ、この機械での実測。値は数フレーム遅れて届く。拡張が無い環境では、測れないとだけ表示する。', sec: 11, cam: [-10, 45, 80], look: [0, 0, 0], ease: 'inout', draw: 'gpuBars' },
        { lead: '引くと、描く相手が増える', text: '同じ棒のまま、カメラだけを上げていく。画面の全画素を使うパスはあまり変わらず、G-buffer と影が、映る兵と木の数につれて動く。', sec: 13, cam: [40, 700, 1100], look: [0, 0, 0], ease: 'inout', draw: 'gpuBars' },
        { lead: '遠い兵ほど、少ない三角形で', text: '兵の LOD は4段と寄り専用。右は、いま描いている人数と三角形を段ごとに数えたもの。遠景は人数で勝り、近景は一人の細かさで勝る。', sec: 12, cam: [10, 60, 100], look: [0, 0, 0], ease: 'inout', draw: 'triBars' },
        { lead: '解像度を変えると、どの棒が縮む？', text: '描画解像度の倍率を一往復させる。画素に比例する棒と、頂点に比例する棒が見分けられる。このあと、ツマミを動かしてみてください。', sec: 14, cam: [0, 12, 44], look: [0, 1, 0], ease: 'inout', knobs: ['scale'], sweep: { knob: 'scale', from: 1, to: .5 }, draw: 'gpuBarsR' },
      ],
      numbers: [['計測', 'TIME_ELAPSED_EXT。この機械の実測', 'kit.gpu()'], ['兵の LOD の境', '24／92／480 m × bias ÷ zoom', 'troops.js T.lod'], ['LOD bias', '.45／.8／1.2／2.2', 'PRESETS_Q.*.lod']],
      code: { file: 'troops.js', title: '人ごとの LOD 段', text: `A = [24 * Math.min(bias, 1.6) / zf, 92 * bias / zf, 480 * bias / zf];
const d = Math.hypot(a.x - e.x, h + 1.6 - e.y, a.z - e.z) / (p.t === 4 ? 1.3 : 1);
let l = d < A[0] * 1.35 ? 0 : d < A[1] ? 1 : d < A[2] ? 2 : 3;` },
      refs: [],
      limits: 'タイマークエリーは GPU の並列実行を直列に見せるので、棒の合計はフレーム時間と一致しない。ブラウザーが分解能を粗くしている場合もある。',
    },
  ],

  setup(kit) {
    const { eng, troops, T3 } = kit, E = () => eng.b, now = () => performance.now() / 1000;
    const sz = (t) => t ? `${t.width}×${t.height}` : '';
    // ── 分解表示 ──
    kit.pass('gAlbedo', 'void main(){ o=vec4(textureLod(tG0,vUv,0.).rgb,1.); }');
    kit.pass('gNormal', 'void main(){ float d=textureLod(tDepth,vUv,0.).r; vec3 n=normalize(textureLod(tG1,vUv,0.).xyz); o=d>=1.?vec4(vec3(.06),1.):vec4(n*.5+.5,1.); }');
    kit.pass('gRough', 'void main(){ float d=textureLod(tDepth,vUv,0.).r,b=textureLod(tG1,vUv,0.).w; o=vec4(d>=1.?vec3(.04):vec3(b-2.*floor(b*.5)),1.); }');
    kit.pass('gClass', `void main(){ float d=textureLod(tDepth,vUv,0.).r,b=textureLod(tG1,vUv,0.).w; int k=int(b*.5); vec3 a=textureLod(tG0,vUv,0.).rgb; float l=.35+.65*dot(a,vec3(.3,.6,.1));
      vec3 c=k==1?vec3(.36,.80,.42):k==2?vec3(1.,.62,.45):k==3?vec3(.95,.25,.20):k==4?vec3(.55,.60,1.):vec3(.42); o=vec4(d>=1.?vec3(.04):c*l,1.); }`);
    kit.pass('gMotion', `void main(){ vec2 v=textureLod(tG2,vUv,0.).xy*uRes; float m=length(v),a=atan(v.y,v.x); vec3 h=clamp(abs(mod(a/6.28318*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); float g=dot(textureLod(tG0,vUv,0.).rgb,vec3(.33)); o=vec4(vec3(g*.16)+h*(1.-exp(-m*.35)),1.); }`);
    kit.pass('gDepth', 'void main(){ float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)); float z=length(P-uCam),k=clamp(log2(max(z,1.))/13.,0.,1.); vec3 c=mix(vec3(1.,.86,.55),mix(vec3(.25,.55,.75),vec3(.03,.05,.12),smoothstep(.45,1.,k)),smoothstep(.12,.5,k)); c*=.82+.18*step(.12,fract(k*13.)); o=vec4(d>=1.?vec3(0.):c,1.); }');
    kit.pass('aoOnly', 'void main(){ o=vec4(vec3(textureLod(tAO,vUv,0.).r),1.); }');
    kit.pass('shadowOnly', 'void main(){ float d=textureLod(tDepth,vUv,0.).r; if(d>=1.){ o=vec4(.72,.76,.82,1.); return; } vec3 P=worldPos(vUv,d),N=normalize(textureLod(tG1,vUv,0.).xyz); float nl=dot(N,uSunDir),s=nl>0.?shadowPCSS(P,N,uSunDir,ign(gl_FragCoord.xy,uFrame),12):0.; o=vec4(vec3(.07+.90*s*mix(.55,1.,sat(nl))),1.); }');
    kit.pass('volOnly', 'void main(){ vec4 v=textureLod(tVol,vUv,0.); vec3 c=v.rgb*1.6; c=c/(1.+c); o=vec4(pow(c,vec3(1./2.2)),1.); }');
    kit.pass('hdrOnly', 'void main(){ vec3 c=textureLod(tHdr,vUv,0.).rgb*.28; o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }');
    kit.pass('histOnly', 'void main(){ vec3 c=textureLod(tHist,vUv,0.).rgb*.28; o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }');
    kit.pass('bloomOnly', 'void main(){ vec3 c=textureLod(tBloom0,vUv,0.).rgb/6.*.45; o=vec4(pow(c/(1.+c),vec3(1./2.2)),1.); }');
    kit.pass('skyLut', 'void main(){ vec3 c=textureLod(tSky,vUv,0.).rgb*.25; o=vec4(pow(c/(1.+c),vec3(1./2.2)),1.); }');
    kit.pass('smokeMap', 'void main(){ vec4 s=textureLod(tSmoke,vUv,0.); o=vec4(pow(vec3(1.,.92,.80)*min(s.r*2.4,1.)+vec3(.70,.45,.20)*min(s.a,1.)*.6+vec3(.03,.04,.05),vec3(.6)),1.); }');
    kit.pass('csm', `void main(){ vec2 q=vUv*2.; ivec2 c=ivec2(q); int k=c.x+(1-c.y)*2; vec2 u=fract(q); u.x=(u.x-.5)*uRes.x/uRes.y+.5; if(abs(u.x-.5)>.49||abs(u.y-.5)>.49){ o=vec4(.02,.025,.03,1.); return; } float a=shRaw(k,u); vec2 e=vec2(1./512.,0.); float g=clamp((shRaw(k,u+e)+shRaw(k,u-e)+shRaw(k,u+e.yx)+shRaw(k,u-e.yx)-4.*a)*60.*float(k+1)+.5,0.,1.); vec3 t=k==0?vec3(.91,.35,.29):k==1?vec3(.37,.77,.42):k==2?vec3(.36,.55,1.):vec3(.94,.80,.29); o=vec4(t*(a>=1.?.06:(.18+.55*g+.35*(1.-a))),1.); }`);
    const uPose = { value: null }; kit.pass('tPose', 'uniform highp sampler2D tPoseP; void main(){ vec4 a=textureLod(tPoseP,vUv,0.); if(a.y<-400.){ o=vec4(.02,.025,.03,1.); return; } o=vec4(fract(a.x/900.+.5),fract(a.z/900.+.5),.5+.5*sin(a.w),1.); }', { tPoseP: uPose });
    const syncPose = () => { uPose.value = troops.U.tP0.value; };
    kit.on('enter:0-1', syncPose);

    // ── 光を足していく段階。LIGHT_FS の項を消した版 ──
    // 段の番号 USTG で、項ごとに if で囲む。左の画と右の画は USTG の値だけが違う（uniform は three.js の控えで混ざるので定数にする）
    for (let i = 1; i <= 6; i++) kit.variant('st' + i, 'light', [['void main(){', `\n#undef USTG\n#define USTG ${i}.\nvoid main(){`]]);
    kit.variant('stage', 'light', [['float sh=nl>0.||tr>0.?shadowPCSS(P,N,L,rnd,TAPS):0.;', 'float sh=nl>0.||tr>0.?(USTG>1.5?shadowPCSS(P,N,L,rnd,TAPS):1.):0.;'], ['sh*=cloudShadow(P,L);', 'if(USTG>1.5) sh*=cloudShadow(P,L);'], ['if(dist<900.) cT=contact(', 'if(USTG>1.5&&dist<900.) cT=contact('], ['float cs=water?0.:crowdShade(P);', 'float cs=water||USTG<1.5?0.:crowdShade(P);'],
      ['c+=dif*am*aoc;', 'if(USTG>2.5) c+=dif*am*aoc;'], ['float ao=mix(1.,textureLod(tAO,vUv,0.).r,uAOon);', 'float ao=USTG>3.5?mix(1.,textureLod(tAO,vUv,0.).r,uAOon):1.;'], ['if(coat>0.) c+=envAt(', 'if(USTG>4.5&&coat>0.) c+=envAt('], ['c+=env*eb*mix(ao*ao', 'if(USTG>4.5) c+=env*eb*mix(ao*ao'], ['c=c*v.a+v.rgb;', 'if(USTG>5.5) c=c*v.a+v.rgb;']]  );
    kit.variant('expoHold', 'expo', [['mix(p,e,uK)', 'mix(p,e,uK>.99?1.:0.)']]);
    // 左の画＝一つ前の段階、右の画＝いま足した段階。露出は両方とも止める
    [[1, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 6]].forEach(([a, b], i) => kit.on(`beat:0-3:${i + 1}`, () => { void b; kit.variantOn(...(i < 5 ? ['stage', 'st' + a, 'expoHold'] : [])); }));
    kit.variant('taaOff', 'taa', [['if(uReset>.5||', 'if(true||']]);
    kit.variant('noTone', 'final', [['c=aces(c);', 'c=clamp(c,0.,1.);']]);

    // ── 図 ──
    const D = (n, f) => kit.draw(n, (g, ...a) => { SF = kit.safe; SF.r = SF.x + SF.w; f(g, ...a); });
    D('buffers', (g) => { const b = E(), x = SF.r - 230, y = SF.y; panel(g, x, y, 230, 88); txt(g, '描画解像度', x + 16, y + 20, { s: 13, c: C.in, plain: 1 }); txt(g, `${b.w}×${b.h}`, x + 16, y + 44, { s: 22, b: 1, plain: 1 }); txt(g, `霧 ${sz(b.vol)}　AO ${sz(b.ao)}`, x + 16, y + 70, { s: 12, mono: 1, plain: 1 }); });
    // 見せ場：完成画が板に分かれて奥へ並び、作られる順に灯って、また一枚に重なる
    const EX = [['gDepth', '深度', 'D32F'], ['gAlbedo', 'albedo', 'RGBA8'], ['gNormal', '法線', 'RGBA16F'], ['gMotion', '動きベクトル', 'RGBA16F'], ['aoOnly', 'AO', '半分の解像度'], ['shadowOnly', '影', 'CSM + PCSS'], ['volOnly', '体積霧', '半分の解像度'], ['hdrOnly', 'ライティング', 'HDR RGBA16F'], ['final', '完成画', '画面へ']], NX = EX.length, ex = { sc: null };
    const exInit = () => { ex.sc = new T3.Scene(); ex.cam = new T3.PerspectiveCamera(30, 1, .1, 200); const geo = new T3.PlaneGeometry(1, 1); ex.m = EX.map((_, j) => { const m = new T3.Mesh(geo, new T3.ShaderMaterial({ glslVersion: T3.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: T3.DoubleSide, uniforms: { tA: { value: null }, uA: { value: 1 }, uE: { value: 0 }, uH: { value: 0 }, uS: { value: 1 }, uAsp: { value: 1.7 } }, vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform float uA,uE,uH,uS,uAsp; void main(){ vec2 e=min(vUv,1.-vUv); e.x*=uAsp; float d=min(e.x,e.y); vec3 c=texture(tA,vUv).rgb; float w=vUv.y+(vUv.x-.5)*.15, s=mix(-.15,1.15,uS), lit=1.-smoothstep(s-.01,s+.01,w); c=mix(vec3(.05,.07,.09)+c*.10,c,lit); c+=vec3(1.,.62,.25)*exp(-abs(w-s)*60.)*step(.001,uS)*step(uS,.999)*1.4; vec3 edge=mix(vec3(.44,.83,1.)*.55,vec3(1.,.70,.28),uH); c=mix(c,edge,smoothstep(.009,.004,d)*uE); c+=vec3(1.,.6,.2)*exp(-d*45.)*.30*uH*uE; o=vec4(c,uA*mix(.16,1.,max(lit,smoothstep(.009,.004,d)))); }` })); m.frustumCulled = false; m.renderOrder = j; ex.sc.add(m); return m; }); };
    D('explode', (g) => { if (!ex.sc) exInit(); const r = eng.r, k = kit.beat.k, asp = g.w / g.h, h = 2 * Math.tan(Math.PI / 12) * 10, w = h * asp, lerp = (a, b, t) => a + (b - a) * t;
      const A = .13, B = .80, op = ease(k / A) * ease((1 - k) / (1 - B)), prog = Math.max(0, Math.min(NX - .001, (k - A) / (B - A) * NX)), f = Math.floor(prog), fr = prog - f, foc = k < A ? lerp(NX - 1, 0, ease((k - .04) / (A - .04))) : k > B ? NX - 1 : f - 1 + ease(Math.min(1, fr / .4) * .999 + .001) + (f === 0 ? 1 - ease(fr / .4) : 0), gap = lerp(2.1, 3.0, ease((k - A * .6) / .1)) * op;
      const cam = ex.cam, zf = (Math.max(0, foc) - (NX - 1)) * gap, yaw = -.80 * op, pit = .20 * op, R = lerp(10, k < A ? 24 : lerp(24, 16.5, ease((k - A) / .06)), op), tx = .9 * op, ty = -.55 * op; cam.aspect = asp; cam.position.set(tx + Math.sin(yaw) * Math.cos(pit) * R, ty + Math.sin(pit) * R, zf + Math.cos(yaw) * Math.cos(pit) * R); cam.lookAt(tx, ty, zf); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      ex.m.forEach((m, j) => { const u = m.material.uniforms, on = k < A ? 1 - ease(k / A * 1.6 - .4) : j < f ? 1 : j === f ? Math.min(1, fr / .55) : 0, last = j === NX - 1; m.scale.set(w, h, 1); m.position.set(0, 0, (j - (NX - 1)) * gap); u.tA.value = kit.source(EX[j][0]); u.uAsp.value = asp; u.uE.value = Math.min(1, op * 5); u.uH.value = j === f && k > A && k < .97 ? 1 : 0; u.uS.value = k > B ? 1 : on; u.uA.value = op < .004 ? (last ? 1 : 0) : 1; });
      const ac = r.autoClear; r.setRenderTarget(null); r.setClearColor(0x0a0908, 1); r.clear(); r.autoClear = false; r.render(ex.sc, cam); r.autoClear = ac; r.setClearColor(0, 0);
      if (op < .3) return; const v = new T3.Vector3(), P = (m, x, y) => { v.set(x, y, 0).applyMatrix4(m.matrixWorld).project(cam); return [(v.x * .5 + .5) * g.w, (.5 - v.y * .5) * g.h, v.z]; }; ex.m.forEach((m, j) => { const [x, y, z] = P(m, -.5, .5), hot = j === f && k > A; if (z > 1 || x < -200 || x > g.w + 50) return; if (hot) return; g.globalAlpha = (j < f ? .8 : .45) * op; txt(g, EX[j][1], x + 6, y - 11, { s: 13, c: C.in }); g.globalAlpha = 1; });
      if (k > A && k < .97) { const [x, y] = P(ex.m[f], -.5, .5), X = Math.max(SF.x, x), Y = Math.max(SF.y + 4, y - 30); panel(g, X, Y - 20, 300, 44); g.fillStyle = C.hot; g.fillRect(X, Y - 20, 5, 44); txt(g, `${f + 1}　${EX[f][1]}`, X + 16, Y + 2, { s: 21, b: 1, plain: 1 }); txt(g, EX[f][2], X + 288, Y + 3, { a: 'right', s: 13, mono: 1, c: C.in, plain: 1 }); } });
    // 画面の中ほどにいる兵を一人選び、足元を指し続ける
    let pick = -1; kit.on('beat', () => { pick = -1; }); const man = (u0, u1) => { let b = null, bd = 1e9; const W = innerWidth, H = innerHeight; for (const [, q] of troops.near?.at ?? []) for (const a of q.list) { if (!(a.ex > .5) || a.type > 3) continue; if (a.id === pick) return a; const p = kit.project(a.x, kit.heightAt(a.x, a.z), a.z); if (!p.on || p.x < W * u0 || p.x > W * u1 || p.y > H * .68) continue; const d = Math.abs(p.z - 13); if (d < bd) { bd = d; b = a; } } if (b) pick = b.id; return b; };
    for (const c of this.chapters) for (const b of c.beats) if (b.focus === 'feet') b.focus = () => { const a = man(.6, .82); return a && { at: [a.x, kit.heightAt(a.x, a.z) + .5, a.z], r: 1.3, label: '足元と、体の片側', dim: .25 }; };
    const layer = (n, t, s) => D(n, (g) => tag(g, t, typeof s === 'function' ? s() : s));
    layer('tagAlbedo', 'RT0　albedo', () => `RGBA8  ${E().w}×${E().h}`); layer('tagNormal', 'RT1　法線', 'RGBA16F  xyz = world normal'); layer('tagMotion', 'RT2　動きベクトル', '色＝向き　明るさ＝画素/フレーム'); layer('tagDepth', '深度', 'D32F  縞は距離が2倍になるごと'); D('tagTaa', (g) => { // 同じ場所を両方から切り出して拡大
      const k = 5, w = Math.min(300, SF.w * .26), h = w * .62, y = SF.y + 44, u = [.5 - w / k / g.w / 2, .5 - h / k / g.h / 2, .5 + w / k / g.w / 2, .5 + h / k / g.h / 2]; for (const [t, x, n, c] of [['final', SF.x + 4, 'TAA あり', C.in], ['variant:taaOff', SF.r - w - 4, 'TAA なし', C.hot]]) { kit.pip(g, t, box(x, y, w, h), `${n}　画面の中央を ${k}倍`, { uv: u, color: c }); } const bx = (u[0]) * g.w, by = (1 - u[3]) * g.h; g.strokeStyle = C.hot; g.lineWidth = 2; g.strokeRect(bx, by, w / k, h / k); });
    D('legendClass', (g) => { tag(g, 'RT1.a　粗さ＋材質の種類', 'roughness + 2 × class'); [['0 標準', '#8a8a8a'], ['1 葉', '#5ccc6b'], ['2 肌', '#ff9e73'], ['3 漆', '#f24033'], ['4 絹・布', '#8c99ff']].forEach(([s, c], i) => { const X = SF.x + i * 96, y = SF.y + 72; panel(g, X, y, 88, 28); g.fillStyle = c; g.fillRect(X + 8, y + 8, 12, 12); txt(g, s, X + 26, y + 14, { s: 13, plain: 1 }); }); });
    D('bytes', (g) => { const b = E(), px = b.w * b.h, L = [['RT0 RGBA8', 4, '#c9a27a'], ['RT1 RGBA16F', 8, '#8ea9ff'], ['RT2 RGBA16F', 8, '#d98be0'], ['深度 D32F', 4, '#7fd0c0']], x = SF.r - 316, w = 300, y = SF.y + 46; panel(g, x - 16, y, w + 32, 150); txt(g, `${b.w}×${b.h} 画素`, x, y + 22, { s: 14, c: C.in, plain: 1 }); let a = x; for (const [n, k, c] of L) { const q = w * k / 24; g.fillStyle = c; g.fillRect(a, y + 38, q - 2, 26); txt(g, String(k), a + q / 2, y + 51, { a: 'center', s: 14, b: 1, c: '#111', plain: 1 }); a += q; } L.forEach(([n, , c], i) => { g.fillStyle = c; g.fillRect(x + (i % 2) * 150, y + 76 + (i >> 1) * 18, 9, 9); txt(g, n, x + 14 + (i % 2) * 150, y + 81 + (i >> 1) * 18, { s: 12, plain: 1 }); }); txt(g, `合計 ${(px * 24 / 1048576).toFixed(1)} MiB`, x, y + 132, { s: 18, b: 1, c: C.hot, plain: 1 }); });

    // 動いている実物の小窓をつないだ流れ図
    D('flow', (g, t) => { syncPose(); const n = FLOW.length, gap = 14, w = Math.min(170, (SF.w - 20 - gap * (n - 1)) / n), h = w * g.h / g.w, x0 = SF.x + (SF.w - (w + gap) * n + gap) / 2, y = SF.y + 14, act = Math.floor(t * 1.1 % n); panel(g, x0 - 14, y - 14, (w + gap) * n - gap + 28, h + 66);
      FLOW.forEach(([name, pass, sub], i) => { const x = x0 + i * (w + gap), on = i === act; if (kit.pip) { g.clearRect(x, y, w, h); kit.pip(g, pass, box(x, y, w, h), ''); } g.lineWidth = on ? 3 : 1; g.strokeStyle = on ? C.hot : 'rgba(255,255,255,.35)'; g.strokeRect(x, y, w, h); if (i) { g.strokeStyle = g.fillStyle = on ? C.hot : C.in; g.lineWidth = 2; g.beginPath(); g.moveTo(x - gap + 1, y + h / 2); g.lineTo(x - 4, y + h / 2); g.stroke(); g.beginPath(); g.moveTo(x - 1, y + h / 2); g.lineTo(x - 7, y + h / 2 - 4); g.lineTo(x - 7, y + h / 2 + 4); g.fill(); }
        txt(g, name, x + w / 2, y + h + 16, { a: 'center', s: 13, b: 1, c: on ? C.hot : C.fg, plain: 1 }); txt(g, sub, x + w / 2, y + h + 34, { a: 'center', s: 11, c: C.in, plain: 1 }); }); });

    const STEP = ['直接光', '影', '環境光', 'AO', '映り込み', '霧']; let addK = 1;
    [1, 2, 3, 4, 6, 6].forEach((v, i) => kit.on(`beat:0-3:${i + 1}`, () => { addK = v; }));
    D('addBar', (g) => { const w = 92, x0 = SF.x + 10, y = SF.y + 52; panel(g, x0 - 10, y - 8, w * 6 + 16, 44); STEP.forEach((s, i) => { const on = i < addK, hot = i === addK - 1; g.fillStyle = hot ? C.hot : on ? 'rgba(111,211,255,.55)' : 'rgba(255,255,255,.10)'; g.fillRect(x0 + i * w, y, w - 6, 28); txt(g, (i ? '＋' : '') + s, x0 + i * w + (w - 6) / 2, y + 14, { a: 'center', s: 13, b: hot, c: hot ? '#1a1206' : on ? '#fff' : C.off, plain: 1 }); }); });

    // jitter の16点と、いまの点
    const H = (n, b) => { let f = 1, r = 0; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; };
    D('jitter', (g) => { const s = 150, x = SF.r - s - 14, y = SF.y + 12, k = eng.frame % 16; panel(g, x - 14, y - 12, s + 28, s + 44); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.strokeRect(x, y, s, s); for (let i = 0; i < 16; i++) { g.fillStyle = i === k ? C.hot : C.in; g.beginPath(); g.arc(x + H(i + 1, 2) * s, y + (1 - H(i + 1, 3)) * s, i === k ? 7 : 3.5, 0, 7); g.fill(); } txt(g, '1画素の中の標本点', x + s / 2, y + s + 18, { a: 'center', s: 13, plain: 1 }); });
    D('mips', (g) => { const b = E(), w0 = Math.min(250, g.w * .2); let x = SF.x + 12; const y = SF.y + 54; panel(g, SF.x, SF.y + 44, w0 * 2.05 + 76, w0 * 9 / 16 + 44); b.mips.forEach((m, i) => { const w = w0 / 2 ** (i * .72), h = w * m.height / m.width; g.clearRect(x, y, w, h); kit.tex(g, m.texture, box(x, y, w, h), { mode: 'hdr', gain: .28 }); g.strokeStyle = 'rgba(255,255,255,.4)'; g.strokeRect(x, y, w, h); if (i < 4) txt(g, `1/${2 ** (i + 1)}`, x + w / 2, y + h + 13, { a: 'center', s: 12, c: C.in, plain: 1 }); x += w + 10; }); });
    // 露出の測光点と、時間変化。露出は 1×1 の RT なので、章の間だけ小さく読み戻す
    const hist = []; let px = null; const readExpo = () => { const r = eng.r, gl = r.getContext(), o = r.getRenderTarget(); px ??= new Float32Array(4); r.setRenderTarget(eng.expo[1]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); r.setRenderTarget(o); return px[0]; }; let last = 0;
    D('meter', (g) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const u = (i + .5) / 8, v = (j + .5) / 8, k = 1 - .6 * Math.hypot(u - .5, v - .5); g.strokeStyle = `rgba(255,174,66,${k * k})`; g.lineWidth = 2; g.beginPath(); g.arc(u * g.w, v * g.h, 3 + 26 * (k - .55), 0, 7); g.stroke(); }
      const t = now(); if (t - last > .25) { last = t; const e = readExpo(); if (Number.isFinite(e)) { hist.push(e); if (hist.length > 60) hist.shift(); } } const x = SF.r - 276, y = SF.y + 10, w = 260, h = 90; panel(g, x - 16, y - 10, w + 32, h + 46); const mx = Math.max(...hist, .1) * 1.15; g.strokeStyle = C.hot; g.lineWidth = 2; g.beginPath(); hist.forEach((e, i) => g.lineTo(x + i / 59 * w, y + h - e / mx * h)); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.strokeRect(x, y, w, h); txt(g, `露出 ${hist.at(-1)?.toFixed(3) ?? '—'}（直近15秒）`, x, y + h + 18, { s: 13, plain: 1 }); });

    // GPU 時間。kit.gpu() の名前は土台が決めるので、届いた順のまま出す
    const smooth = new Map();
    const JP = { pose: '姿勢', shadow0: '影　段0', shadow1: '影　段1', shadow2: '影　段2', shadow3: '影　段3', crowd: '遠い兵の影', smoke: '硝煙', sky: '空の LUT', gbuffer: 'G-buffer', ao: 'AO', vol: '霧・雲', light: 'ライティング', fx: '半透明', taa: 'TAA', mb: '動きぼけ', dof: 'ピント', late: '矢など', down: 'ブルーム縮小', up: 'ブルーム拡大', expo: '露出', final: '仕上げ' }, ORD = Object.keys(JP), colOf = (k) => k.startsWith('shadow') ? C.seg[+k[6]] : C.in;
    D('gpuBarsR', (g) => gpuBars(g, SF.r - Math.min(300, g.w * .24) - 196)); D('gpuBars', (g) => gpuBars(g, SF.x));
    const gpuBars = (g, X0) => { const G = kit.gpu?.(), x = X0 + 12, y = SF.y + 14, bw = Math.min(300, g.w * .24); const L = G ? Object.entries(G).filter(([, v]) => Number.isFinite(v)) : [];
      if (!L.length) { panel(g, x - 12, y - 14, 372, 58); txt(g, 'この環境では GPU 時間を測れません', x, y + 4, { s: 15, b: 1, plain: 1 }); txt(g, 'EXT_disjoint_timer_query_webgl2 が使えない、または計測待ち', x, y + 27, { s: 12, c: C.off, plain: 1 }); return; }
      for (const [k, v] of L) smooth.set(k, (smooth.get(k) ?? v) * .9 + v * .1); const Q = L.map(([k]) => [k, smooth.get(k)]).sort((a, b) => b[1] - a[1]).slice(0, 14).sort((a, b) => ORD.indexOf(a[0]) - ORD.indexOf(b[0])), sum = L.reduce((s, [k]) => s + smooth.get(k), 0), top = Math.max(...Q.map((q) => q[1])), mx = Math.max(top, .5), rh = 21; panel(g, x - 12, y - 14, bw + 196, Q.length * rh + 58); txt(g, `GPU 合計 ${sum.toFixed(1)} ms`, x, y + 4, { s: 17, b: 1, c: C.hot, plain: 1 }); txt(g, `${E().w}×${E().h}`, x + bw + 170, y + 4, { a: 'right', s: 12, mono: 1, c: C.in, plain: 1 });
      Q.forEach(([k, v], i) => { const yy = y + 28 + i * rh; txt(g, JP[k] ?? k, x + 104, yy, { a: 'right', s: 12.5, b: v === top, plain: 1 }); g.fillStyle = v === top ? C.hot : colOf(k); g.fillRect(x + 112, yy - 7, Math.max(1, v / mx * bw), 13); txt(g, v.toFixed(2), x + 118 + v / mx * bw, yy, { s: 12, mono: 1, plain: 1 }); }); txt(g, 'ms　この機械での実測　上から描く順　橙＝最大', x, y + 32 + Q.length * rh, { s: 11.5, c: '#c5cad0', plain: 1 }); };
    // 段ごとの人数と三角形。描画用の番号の数から直接数える
    const count = () => { const n = [0, 0, 0, 0], tr = [0, 0, 0, 0]; const S = kit.tris?.(); if (S?.lod) return S.lod; eng.scene.traverseVisible((m) => { const l = m.isMesh ? m.material.defines?.LOD : undefined; if (!(l >= 0) || m.material.defines.HERO !== undefined || !m.geometry.instanceCount) return; const g = m.geometry, k = g.instanceCount; n[l] += k; tr[l] += k * (g.index ? g.index.count : g.attributes.position.count) / 3; }); return n.map((v, i) => [v, tr[i]]); };
    D('triBars', (g) => { const S = count(), L = S.map((s, i) => Array.isArray(s) ? s : [s.n ?? s.people ?? 0, s.tri ?? s.tris ?? 0]), x = SF.r - 376, y = SF.y + 14, w = 170, a = Math.max(1, ...L.map((q) => q[0])), b = Math.max(1, ...L.map((q) => q[1])); panel(g, x - 14, y - 14, 390, 186); txt(g, '人数', x + 66 + w * .4, y + 4, { a: 'center', s: 13, c: C.in, plain: 1 }); txt(g, '三角形', x + 66 + w * 1.45, y + 4, { a: 'center', s: 13, c: C.in, plain: 1 });
      L.forEach(([n, t], i) => { const yy = y + 32 + i * 30; txt(g, `LOD ${i}`, x, yy, { s: 14, b: 1, c: C.seg[i], plain: 1 }); g.fillStyle = C.seg[i]; g.fillRect(x + 58, yy - 8, n / a * w * .42, 16); txt(g, fmt(n), x + 62 + n / a * w * .42, yy, { s: 12, mono: 1, plain: 1 }); g.fillStyle = C.seg[i]; g.fillRect(x + 66 + w, yy - 8, t / b * w * .38, 16); txt(g, fmt(t), x + 70 + w + t / b * w * .38, yy, { s: 12, mono: 1, plain: 1 }); }); txt(g, `合計 ${fmt(L.reduce((s, q) => s + q[1], 0))} 三角形`, x, y + 156, { s: 15, b: 1, c: C.hot, plain: 1 }); });
    let sc0 = null; kit.knob('scale', { label: '描画解像度の倍率', min: .4, max: 1.5, step: .1, get: () => eng.Q.scale, set: (v) => { if (Math.abs(eng.Q.scale - v) < 1e-3) return; eng.Q.scale = v; eng.resize(); } });
  },
};
