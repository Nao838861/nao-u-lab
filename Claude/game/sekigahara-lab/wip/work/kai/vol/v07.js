// 巻7 ポストプロセス。数値と引用は engine.js（TAA_FS・MB_FS・DOF_FS・DOWN_FS・UP_FS・EXPO_FS・FINAL_FS・render・post）と troops.js（arrow）を読んで書いた。
// 画の分解は、本編が今まさに描いた中間バッファを読む。値の差し替えは pin() で行い、章を出る時に必ず戻す。
const ORANGE = '#ffae42', CYAN = '#6fd3ff', GRAY = '#8d8a82';

/** render() が毎フレーム書き込む値を、上から押さえる。off() で本編の値に戻る */
const pin = (o, k) => {
  const P = (o.__pin7 ??= {}); if (P[k]) return P[k];
  let raw = o[k], ov = null; const get = () => (ov === null ? raw : typeof ov === 'function' ? ov(raw) : ov);
  Object.defineProperty(o, k, { configurable: true, enumerable: true, get, set: (v) => { raw = v; } });
  return (P[k] = { set: (v) => { ov = v; }, off: () => { ov = null; }, get, raw: () => raw, on: () => ov !== null });
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ez = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;

// 分解パスで共通に使う GLSL。色の式は FINAL_FS から写した
const LOOK = `
uniform sampler2D k7Mb,k7Src,k7Exp; uniform float k7Fix,k7Warm;
vec3 k7aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
vec3 k7grade(vec3 c){c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.10);c=.18*pow(max(c,0.)/.18,vec3(1.13));c*=mix(vec3(1),vec3(1.045,1.,.94),k7Warm);return pow(k7aces(c),vec3(1./2.2));}
vec3 k7look(vec3 c){return k7grade(c*texelFetch(k7Exp,ivec2(0),0).r*1.75);}
vec3 k7lin(vec3 c){return pow(clamp(c*k7Fix,0.,1.),vec3(1./2.2));}
float k7lum(vec3 c){return dot(c,vec3(.3,.6,.1));}
`;

const PASS = {
  // 7つの段を縦の短冊で同時に見せる。最後の短冊だけが実際の出力
  slit: LOOK + `uniform float k7Open;
vec3 k7stage(int s,vec2 uv){ if(s>=6) return textureLod(tFinal,uv,0.).rgb;
  vec3 c=s==0?textureLod(tHdr,uv,0.).rgb:s==1?textureLod(tHist,uv,0.).rgb:s==2?textureLod(k7Mb,uv,0.).rgb:textureLod(k7Src,uv,0.).rgb;
  if(s>=4) c=mix(c,textureLod(tBloom0,uv,0.).rgb/6.,.075);
  if(s>=5){ vec2 q=uv-.5; return pow(clamp(c*texelFetch(k7Exp,ivec2(0),0).r*1.75*(1.-dot(q,q)*.42),0.,1.),vec3(1./2.2)); }
  return k7lin(c); }
void main(){ float u=vUv.x+(vUv.y-.5)*.10,x=u*7.,f=fract(x); int s=int(clamp(floor(x),0.,6.)); vec3 c=u<k7Open?k7stage(s,vUv):textureLod(tFinal,vUv,0.).rgb;
  float w=7./uRes.x*1.6; if(u<k7Open&&x>.5&&x<6.9) c=mix(c,vec3(1.),smoothstep(w,0.,min(f,1.-f))*.85);
  if(abs(u-k7Open)<2./uRes.x&&k7Open<1.) c=vec3(1.,.68,.26); o=vec4(c,1.); }`,
  raw: LOOK + 'void main(){ o=vec4(k7look(textureLod(tHdr,vUv,0.).rgb),1.); }',
  taa: LOOK + 'void main(){ o=vec4(k7look(textureLod(tHist,vUv,0.).rgb),1.); }',
  // 同じ場所を8倍に拡大し、積算の前と後を並べる
  loupe: LOOK + `uniform vec4 k7Lp; uniform float k7Pair;
void main(){ vec2 p=gl_FragCoord.xy,R=uRes; float S=R.y*.40,g=R.y*.012; vec3 c=textureLod(tFinal,vUv,0.).rgb*.5; vec2 ctr=floor(k7Lp.xy*R)+.5; float z=k7Lp.z,src=S/z*.5;
  vec2 d=abs(p-ctr); float e=max(d.x,d.y); if(e<src) c=textureLod(tFinal,vUv,0.).rgb; if(abs(e-src-1.)<1.6) c=vec3(1.,.68,.26);
  for(int i=0;i<2;i++){ vec2 o0=vec2(R.x*k7Lp.w+(i==0?-S-g:g),R.y*.44),q=p-o0; if(q.x>=0.&&q.y>=0.&&q.x<S&&q.y<S){ ivec2 t=ivec2((ctr+(q-S*.5)/z)/uRes*vec2(textureSize(tHdr,0)));
      if(k7Pair>.5&&i==1) c=texelFetch(tFinal,ivec2(ctr+(q-S*.5)/z),0).rgb; else c=k7look(k7Pair>.5?texelFetch(k7Src,t,0).rgb:i==0?texelFetch(tHdr,t,0).rgb:texelFetch(tHist,t,0).rgb); }
    vec2 k=abs(q-S*.5)-S*.5; if(abs(max(k.x,k.y))<1.5) c=i==0?vec3(.55):vec3(1.,.68,.26); }
  o=vec4(c,1.); }`,
  // TAA_FS の最後の o.a に ma（箱からのはみ出し量）を書かせた版を読む
  clip: LOOK + `void main(){ vec3 c=vec3(k7lum(textureLod(tFinal,vUv,0.).rgb))*.42; float m=textureLod(tHist,vUv,0.).a; float k=smoothstep(1.,1.6,m); vec3 h=mix(vec3(1.,.55,.16),vec3(1.,.95,.75),smoothstep(2.,8.,m)); o=vec4(mix(c,h,k*.92),1.); }`,
  // 動きベクトル。矢印は 1 フレームの移動量を k7Gain 倍に伸ばしたもの
  velocity: LOOK + `uniform float k7Gain; float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/max(dot(d,d),1e-4),0.,1.));}
void main(){ vec2 p=gl_FragCoord.xy; float cs=uRes.y/26.; vec3 c=vec3(k7lum(textureLod(tFinal,vUv,0.).rgb))*.45; float a=0.; vec3 h=vec3(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 C=(floor(p/cs)+.5+vec2(x,y))*cs; if(C.x<0.||C.y<0.||C.x>uRes.x||C.y>uRes.y) continue; vec2 v=textureLod(tG2,C/uRes,0.).xy*uRes; float L=length(v); if(L<.15){ float q=smoothstep(1.6,.8,length(p-C)); if(q>a){a=q;h=vec3(.45);} continue; }
    vec2 w=v*k7Gain; float W=min(length(w),cs*1.35); w=w/length(w)*W; vec2 E=C+w*.5,B=C-w*.5,n=normalize(w),r=vec2(-n.y,n.x); float d=min(seg(p,B,E),min(seg(p,E,E-n*cs*.18+r*cs*.12),seg(p,E,E-n*cs*.18-r*cs*.12))),q=smoothstep(uRes.y/1080.*1.9,uRes.y/1080.*.7,d); if(q>a){a=q;h=mix(vec3(.44,.83,1.),vec3(1.,.68,.26),smoothstep(1.,14.,L*1080./uRes.y));} }
  o=vec4(mix(c,h,a),1.); }`,
  // MB_FS の近傍8点と同じ探索。自分の速度でなく、近くの速い物の速度を採った画素を橙に
  neigh: LOOK + `void main(){ vec2 v=textureLod(tG2,vUv,0.).xy; float m=dot(v,v),d0=textureLod(tDepth,vUv,0.).r,r=.5; bool nb=false; vec2 best=v;
  for(int i=0;i<8;i++){ float a=(float(i)+r)*.7854; vec2 q=vUv+vec2(cos(a),sin(a))*uRes.y*(i%2==0?.007:.016)/uRes; vec2 w=textureLod(tG2,q,0.).xy; float l=dot(w,w); if(l>m*1.4&&textureLod(tDepth,q,0.).r<=d0+.0005){m=l;best=w;nb=true;} }
  float L=length(best*uRes); vec3 c=vec3(k7lum(textureLod(tFinal,vUv,0.).rgb))*.40; float k=smoothstep(1.2,4.,L); c=mix(c,nb?vec3(1.,.68,.26):vec3(.44,.83,1.),k*.75); o=vec4(c,1.); }`,
  // DOF_FS の coc() をそのまま
  coc: LOOK + `uniform float k7Focus,k7Aper; float k7z(vec2 q){float d=textureLod(tDepth,q,0.).r;return d>=1.?20000.:length(worldPos(q,d)-uCam);}
void main(){ float d=k7z(vUv),s=clamp((1.-k7Focus/max(d,.1))*k7Aper,-1.,1.)*uRes.y*.014,a=abs(s)*1080./uRes.y; vec3 f=textureLod(tFinal,vUv,0.).rgb,g=vec3(k7lum(f)); vec3 h=s<0.?vec3(1.,.68,.26):vec3(.30,.66,.95); float k=smoothstep(.6,6.,a);
  vec3 c=mix(f,h*(.25+.75*g),clamp(.25+k,0.,.95)*step(.6,a)); o=vec4(c,1.); }`,
  // ブルームの縮小 6 段を、画素の大きさのまま短冊で
  mips: LOOK + `uniform sampler2D k7M0,k7M1,k7M2,k7M3,k7M4,k7M5; uniform float k7Open; vec3 near(sampler2D t,vec2 uv){ivec2 s=textureSize(t,0);return texelFetch(t,clamp(ivec2(uv*vec2(s)),ivec2(0),s-1),0).rgb;}
void main(){ float u=vUv.x+(vUv.y-.5)*.10,x=u*7.,f=fract(x); int s=int(clamp(floor(x),0.,6.)); vec3 c;
  if(s==0||u>k7Open) c=textureLod(k7Src,vUv,0.).rgb; else c=s==1?near(k7M0,vUv):s==2?near(k7M1,vUv):s==3?near(k7M2,vUv):s==4?near(k7M3,vUv):s==5?near(k7M4,vUv):near(k7M5,vUv);
  c=k7look(c); float w=7./uRes.x*1.6; if(u<k7Open&&x>.5&&x<6.9) c=mix(c,vec3(1.),smoothstep(w,0.,min(f,1.-f))*.85); o=vec4(c,1.); }`,
  bloomOnly: LOOK + 'uniform float k7Bk; void main(){ o=vec4(k7look(textureLod(tBloom0,vUv,0.).rgb/6.*k7Bk),1.); }',
  // 露出の計測点。1/32 の絵に、8×8 の点を重みの大きさで置く
  meter: LOOK + `uniform sampler2D k7M4; void main(){ ivec2 S=textureSize(k7M4,0); vec3 m=texelFetch(k7M4,clamp(ivec2(vUv*vec2(S)),ivec2(0),S-1),0).rgb,c=mix(textureLod(tFinal,vUv,0.).rgb,k7look(m),.75)*.62;
  vec2 g=(floor(vUv*8.)+.5)/8.,d=(vUv-g)*uRes; float k=1.-.6*length(g-.5),r=uRes.y*.030*k,l=length(d); vec3 s=textureLod(k7M4,g,0.).rgb; float L=dot(s,vec3(.21,.72,.07)); if(l<r) c=vec3(k7look(vec3(L)).g); if(abs(l-r)<uRes.y*.0016) c=vec3(1.,.68,.26); o=vec4(c,1.); }`,
  // 矢だけを注目させる拡大鏡（最終画を画素のまま拡大）
  zoom: LOOK + `uniform vec4 k7Lp; void main(){ vec2 p=gl_FragCoord.xy,R=uRes; float S=R.y*.46,z=k7Lp.z,src=S/z*.5; vec2 ctr=floor(k7Lp.xy*R)+.5,o0=vec2(R.x*k7Lp.w-S*.5,R.y*.40),q=p-o0; vec3 c=textureLod(tFinal,vUv,0.).rgb; vec2 d=abs(p-ctr); float e=max(d.x,d.y); if(abs(e-src-1.)<1.4) c=vec3(1.,.68,.26);
  if(q.x>=0.&&q.y>=0.&&q.x<S&&q.y<S) c=textureLod(tFinal,(floor(ctr+(q-S*.5)/z)+.5)/R,0.).rgb; vec2 k=abs(q-S*.5)-S*.5; if(abs(max(k.x,k.y))<1.6) c=vec3(1.,.68,.26); o=vec4(c,1.); }`,
};

const STEPS = ['露出だけ（リニアを切り詰めてガンマ）', 'シャープ', 'ブルームの混合', '周辺減光', '彩度 ×1.10', 'コントラスト ^1.13', '色温度 uWarm', 'ACES 近似（Hill）', 'ディザ'];
// FINAL_FS を一段ずつ区切った版。k7S の整数部が段、小数部が左から走る境目になる
const FIN = [
  ['uniform float uFrame,uSharp,uBloomK,uRaw,uWarm;', 'uniform float uFrame,uSharp,uBloomK,uRaw,uWarm,k7S;'],
  ['void main(){ vec2 p=1./uRes,q=vUv-.5; vec3 c=', 'void main(){ float k7=floor(k7S)+step(vUv.x,fract(k7S)*1.02); vec2 p=1./uRes,q=vUv-.5; vec3 c='],
  ['c=clamp(c+(c*4.-n-s-e-w)*uSharp*.25,lo*.85,hi*1.12);', 'if(k7>.5) c=clamp(c+(c*4.-n-s-e-w)*uSharp*.25,lo*.85,hi*1.12);'],
  ['c=mix(c,textureLod(tBloom,vUv,0.).rgb/6.,uBloomK);', 'if(k7>1.5) c=mix(c,textureLod(tBloom,vUv,0.).rgb/6.,uBloomK);'],
  ['c*=ex*1.75*(1.-dot(q,q)*.42);', 'c*=ex*1.75*(k7>2.5?1.-dot(q,q)*.42:1.);'],
  ['c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.10);', 'if(k7>3.5) c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.10);'],
  ['c=.18*pow(max(c,0.)/.18,vec3(mix(1.13,1.09,uFilm.x)));', 'if(k7>4.5) c=.18*pow(max(c,0.)/.18,vec3(mix(1.13,1.09,uFilm.x)));'],
  ['c*=mix(vec3(1),vec3(1.045,1.,.94),uWarm);', 'if(k7>5.5) c*=mix(vec3(1),vec3(1.045,1.,.94),uWarm);'],
  ['c=aces(c); c=pow(c,vec3(1./2.2));', 'c=k7>6.5?aces(c):clamp(c,0.,1.); c=pow(c,vec3(1./2.2));'],
  ['c+=(ign(gl_FragCoord.xy,uFrame)-.5)/255.*2.5;', 'if(k7>7.5) c+=(ign(gl_FragCoord.xy,uFrame)-.5)/255.*2.5;'],
];

const CLIPL = [['履歴をクリップした画素（白いほど外れが大きい）', ORANGE], ['履歴をそのまま使った画素', GRAY]], COCL = [['ピントより手前', ORANGE], ['ピントより奥', CYAN], ['半径 0.6px 未満は元の色', '#dddddd']];
const X = {}; // setup で作る道具。章の anim から使う

export default {
  id: 7, title: 'ポストプロセス', lead: '陰影を付けた HDR から、画面に出る1枚になるまで。どの解像度で何をしているか',
  chapters: [
    {
      id: '7-0', title: 'ライティングの後の7段', question: 'ライティングが終わった HDR から、画面に出るまでに何をしているのか',
      answer: 'TAA・モーションブラー・被写界深度は内部解像度のまま。縮めるのはブルームと露出だけ。最後の1パスで表示色にする',
      scene: { t: 8.6, at: [-2509, -218], cam: [-34, 2.6, 12], look: [30, 2.2, -8], fov: 34, play: true, rate: 1, weather: null },
      beats: [
        { lead: '画面に出る一枚の、最後の仕上げ', text: 'ライティングと半透明の合成が済んだ HDR に、TAA、モーションブラー、被写界深度、ブルーム、自動露出、仕上げの順で処理を掛けます。', sec: 7, cam: [-27, 2.4, 10], look: [30, 2.2, -8], ease: 'inout' },
        { lead: '同じ瞬間を、7つの段で切り分ける', text: '左から、1フレーム分の HDR、TAA、モーションブラー、被写界深度、ブルーム、露出、仕上げ。すべて今描いているフレームの中間バッファです。左の5本はトーンマップ前なので、固定の倍率で表示しています。', sec: 15, cam: [-16, 2.2, 7], look: [34, 2.2, -8], ease: 'linear', show: { pass: 'k7slit' }, draw: 'k7slit', anim: (kit, k) => X.open(k * 2.2) },
        { lead: 'バッファの大きさは、段ごとに違う', text: 'TAA から被写界深度までは G-buffer と同じ W×H の RGBA16F。ブルームは 1/2 から 1/64 までの6段、露出は 1/32 の段を64点読んで1×1の RGBA32F に書きます。', sec: 13, cam: [-8, 2.2, 5], look: [36, 2.2, -8], ease: 'linear', draw: 'k7flow', note: 'W×H は CSS 画素 × pixelRatio × 画質の倍率（軽量 0.7、高・最高 1.0、極 1.4）' },
        { lead: '費用の大半は、縮めない3段にある', text: '1画素の読み取りは TAA が24回、モーションブラーが最大29回、被写界深度は最高画質で82回。GPU 時間は、この機械で今測っている値です。', sec: 11, cam: [2, 2.4, 3], look: [42, 2.4, -8], ease: 'linear', draw: 'k7gpu' },
      ],
      numbers: [
        ['内部解像度 W×H', '描画バッファ × 0.7／1.0／1.0／1.4（軽量／高／最高／極）', 'engine.js PRESETS_Q.scale、resize()'],
        ['TAA', 'W×H・RGBA16F×2（履歴を交互に使う）・24 fetch（色9＋深度9＋速度1＋履歴5）', 'TAA_FS'],
        ['モーションブラー', 'W×H・RGBA16F・最大29 fetch（中心2＋近傍の速度8と深度8＋色11）。0.8px 未満は中心と探索だけで終わる', 'MB_FS'],
        ['被写界深度', 'W×H・RGBA16F・2＋2N fetch（N＝高24、最高40、極64。軽量は切）', 'DOF_FS、PRESETS_Q.dof'],
        ['ブルーム縮小', '1/2・1/4・1/8・1/16・1/32・1/64、RGBA16F、各9 fetch', 'makeBufs()、DOWN_FS'],
        ['ブルーム拡大', '1/32→1/2 の5段、RGBA16F、各10 fetch', 'UP_FS、post()'],
        ['自動露出', '入力 1/32、出力 1×1・RGBA32F×2、64点＋前の値1', 'EXPO_FS'],
        ['仕上げ', '出力は描画バッファ（8bit）、7 fetch（色5＋ブルーム1＋露出1）', 'FINAL_FS'],
      ],
      code: { file: 'engine.js', title: 'render()：TAA からの受け渡し', text: `u.uAlpha.value = still ? .045 : .085; p.taa.run(r, h1);
let src = h1; if (Q.contact && this.blur !== false && dt > 0) { … p.mb.run(r, b.mb); src = b.mb; }
if (Q.dof && this.dofK > .01) { … p.dof.run(r, b.dof); src = b.dof; }
if (this.late.children.some((o) => o.visible)) { … r.render(this.late, cam); … } // ピントのぼけの後に重ねる物
this.post(b, src, dt, null);` },
      refs: [
       {
        "title": "Physically Based Bloom",
        "who": "Alexander Christensen",
        "where": "LearnOpenGL Guest Articles（2022）",
        "url": "https://learnopengl.com/Guest-Articles/2022/Phys.-Based-Bloom",
        "same": "閾値なし・初段だけ輝度の重み・3×3 テントの拡大（1-2-1）・線形補間で混ぜる（本作 .075）。",
        "diff": "縮小は13点ではなく、1.2画素間隔の 3×3 テント（9点）。拡大は毎段 .92 を掛けて足す。",
        "ok": true
       },
       {
        "title": "Next Generation Post Processing in Call of Duty: Advanced Warfare",
        "who": "Jorge Jimenez（Activision Blizzard）",
        "where": "SIGGRAPH 2014, Advances in Real-Time Rendering",
        "url": "https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/",
        "same": "閾値の無い段階的な縮小・拡大という構成（本作は6段）、IGN。",
        "diff": "縮小のフィルターなど細部は、本体を読むまで断定しない。本作の縮小は 1.2 画素間隔の 3×3 テント、拡大も 3×3 テント、初段だけ輝度の重み。",
        "ok": false
       }
      ],
      limits: 'TAA は等倍の積算で、アップスケール（TAAU）はしていない。軽量画質（0.7倍）は最後の仕上げでバイリニア拡大になる。軽量画質ではモーションブラーと被写界深度を省く。モーションブラーの入り切りはコンタクトシャドウの段数（Q.contact）を流用して決めている。',
    },
    {
      id: '7-1', title: 'TAA', question: '1画素に1点しか描かないのに、槍や旗の縁がなぜ滑らかなのか',
      answer: '毎フレーム画素の中の違う点を描き、動きベクトルで前の結果を追って積み重ねている。合わない履歴は、近傍の色の分布へ引き戻す',
      scene: { t: 9.1, at: [-2529, -1197], cam: [-26, 4.4, 16], look: [24, 4.0, -10], fov: 30, play: true, rate: 1, weather: null },
      beats: [
        { lead: '槍も旗も、縁がなめらかに見える', text: 'MSAA は使っていません。遅延シェーディングの G-buffer は1画素1サンプルで、滑らかさは時間方向の積算だけで作っています。', sec: 7, cam: [-22, 4.3, 14], look: [24, 4.0, -10] },
        { lead: '積算を切ると、画がざわつく', text: '左が完成画、右は同じフレームの TAA の前。影・AO・霧の乱数と、1画素未満のジッタがそのまま見えています。', sec: 10, cam: [-17, 4.2, 12], look: [24, 4.0, -10], show: { pass: 'k7raw', split: .5, label: ['TAA の後（完成画）', 'TAA の前（1フレーム）'] } },
        { lead: '毎フレーム、画素の中の違う点を撮る', text: '投影行列を Halton(2,3) の16点で1画素の範囲だけずらします。拡大の左は1フレーム、右は積算後。左の縁は揺れ、右は中間の濃さで止まります。', sec: 12, cam: [-15, 4.2, 11], look: [24, 4.0, -10], show: { pass: 'k7loupe' }, draw: 'k7halton', anim: (kit, k) => X.loupe(mix(.30, .36, ez(k)), .56, 8, .60, 0) },
        { lead: '合わなくなった過去は、引き戻す', text: '橙は履歴をクリップした画素。3×3 の平均と標準偏差から YCoCg の箱（±1.25σ）を作り、外れた履歴を箱の中心へ向けて切り詰めます。動く兵の縁と、隠れていた背景に集まります。', sec: 12, cam: [-6, 4.2, 8], look: [28, 3.6, -10], ease: 'inout', show: { pass: 'k7clip' }, legend: CLIPL },
        { lead: '混ぜる割合を動かしてみる', text: '1フレームの重み α を1から本編の0.085まで下げています。小さいほど滑らかですが、履歴の誤りも長く残ります。動かしてみてください。', sec: 12, cam: [-4, 4.0, 7], look: [28, 3.6, -10], sweep: { knob: 'k7alpha', from: 1, to: .085 }, knobs: ['k7alpha', 'k7hist'], draw: 'k7ema' },
        { lead: '16点のずれが、一本の滑らかな縁になる', text: '画面を1フレームに24画素以上横切る物は α を0.22まで上げ、履歴より今のフレームを優先します。その分だけ、速い物ほど粗く見えます。', sec: 7, cam: [-12, 4.4, 13], look: [24, 3, -10], ease: 'inout' },
      ],
      numbers: [
        ['ジッタ', 'Halton(2,3) 16点、±0.5px', 'engine.js setCam()'],
        ['α（動作中／完全な静止）', '0.085／0.045', 'render()'],
        ['α の上限', '0.22（24 px/フレーム以上）', 'TAA_FS'],
        ['分散クリップ γ', '1.25（3×3、YCoCg）', 'TAA_FS'],
        ['等価サンプル数 (2−α)/α', '0.085→22.5、0.045→43.4、0.22→8.1', 'α からの計算'],
        ['履歴のフィルター', 'Catmull-Rom、角を省いた5回のバイリニア', 'hist()'],
      ],
      code: { file: 'engine.js', title: '分散クリップと混合', text: `vec3 h=yc(tm(hist(pu))); float g=1.25; vec3 lo=m1-m2*g,hi=m1+m2*g;
vec3 ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,v=h-ce,a=abs(v/ex);
float ma=max(a.x,max(a.y,a.z)); if(ma>1.)h=ce+v/ma;
float sp=length(mo*uRes);
o=vec4(itm(rgb(mix(h,c,mix(uAlpha,.22,sat(sp/24.))))),1.);` },
      refs: [
       {
        "title": "High Quality Temporal Supersampling",
        "who": "Brian Karis（Epic Games）",
        "where": "SIGGRAPH 2014, Advances in Real-Time Rendering",
        "url": "https://de45xmedrsdbp.cloudfront.net/Resources/files/TemporalAA_small-59732822.pdf",
        "same": "Halton(2,3)、最前面の動きベクトル、YCoCg、clamp ではなく clip、トーンマップ領域での混合、ノイズの始末を TAA に任せる設計。",
        "diff": "本作は箱を min/max ではなく分散から作る（Salvi）。トーンマップは輝度ではなく最大成分で割る c/(1+max(r,g,b))。揺らしは16点（資料の図は8点）。ちらつき専用の対策は無い。",
        "ok": true
       },
       {
        "title": "An Excursion in Temporal Supersampling",
        "who": "Marco Salvi（NVIDIA）",
        "where": "GDC 2016",
        "url": "https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf",
        "same": "3×3 の平均・分散から箱を作り、履歴を箱の中心へ向けてクリップする。",
        "diff": "本作は γ=1.25 とやや緩く、YCoCg で行う。動きベクトルは最長ではなく、最も手前の画素のものを採る（Karis の方式）。",
        "ok": true
       },
       {
        "title": "Tone mapping",
        "who": "Brian Karis",
        "where": "Graphic Rants（個人ブログ）（2013）",
        "url": "https://graphicrants.blogspot.com/2013/12/tone-mapping.html",
        "same": "TAA の混合とブルーム初段の両方で、明るさの逆数の重みを使う。",
        "diff": "本作は輝度ではなく最大成分 max(r,g,b)。ブルームでは4画素の組ごとではなく、9点それぞれに重みを掛ける。",
        "ok": true
       },
       {
        "title": "Catmull-Rom filtering in 9 fetches（SampleTextureCatmullRom）",
        "who": "Matt Pettineo（TheRealMJP）",
        "where": "GitHub Gist（2016）",
        "url": "https://gist.github.com/TheRealMJP/c83b8c0f46b63f3a88a5986f4fa982b1",
        "same": "本作の hist() は、四隅を省いた5点の版。",
        "diff": "重みの和で割り直し、負の値を0で止める。",
        "ok": true
       }
      ],
      limits: '入力は中心の1テクセルをそのまま使い、ジッタ位置に応じたフィルターの重みは付けていない。反応性マスクも無いので、速度を書かない半透明（煙・火花）は履歴が尾を引きやすく、クリップだけが頼り。小窓の描画は履歴を持たず、2倍の解像度で描いて縮めている。',
    },
    {
      id: '7-2', title: 'ノイズの後始末を TAA に集める', question: '影も AO も霧もサンプル数が足りない。どこでノイズを消すのか',
      answer: '個別のデノイザーは持たず、同じ乱数を毎フレームずらして TAA に平均させる。だから TAA の後の処理のノイズは残る',
      scene: { t: 7.95, at: 'front:fukushima', cam: [-22, 3.6, 15], look: [16, 2.2, -9], fov: 34, play: true, rate: 1, weather: null },
      beats: [
        { lead: '朝霧も影も、わずかな点で描いている', text: '影の半影は最高画質で12点、AO は2方向×6ステップ、霧は44ステップ。どれも1フレームだけではサンプルが足りません。', sec: 7, cam: [-19, 3.5, 13], look: [16, 2.2, -9] },
        { lead: '1フレームだけを見ると、砂をまいたよう', text: '拡大の左が1フレームの HDR、右が積算後です。点の並びは interleaved gradient noise。ばらつきが周囲の画素へ均等に散る乱数です。', sec: 11, cam: [-15, 3.4, 11], look: [16, 2.0, -9], show: { pass: 'k7loupe' }, draw: 'k7loupeKey', anim: (kit, k) => X.loupe(mix(.24, .40, ez(k)), .26, 8, .60, 0) },
        { lead: '乱数は毎フレームずれ、64枚で一巡する', text: '同じ式に uFrame を足して模様をずらします。静止して α が0.045まで下がると、重みで見て約43フレーム分の平均になります。', sec: 11, cam: [-14.6, 3.4, 10.8], look: [16, 2.0, -9], show: { pass: 'k7loupe' }, draw: 'k7ema', anim: (kit, k) => { X.loupe(.40, .26, 8, .60, 0); X.alpha(k < .5 ? 1 : mix(1, .045, ez((k - .5) * 3))); } },
        { lead: 'カメラを振ると、平均が間に合わない', text: '同じ画を、動かしながら見ます。橙のクリップが増えた所は履歴が短くなり、ノイズが戻ります。専用のデノイザーを持たない設計の、いちばんの弱点です。', sec: 11, cam: [-2, 3.6, 16], look: [20, 2.2, -2], ease: 'inout', show: { pass: 'k7clip', split: .5, label: ['完成画', '履歴をクリップした画素'] }, legend: CLIPL },
        { lead: '止まれば、数十フレームで元に戻る', text: 'デノイザーの費用と調整箇所を一つに集めた形です。被写界深度とモーションブラーは TAA の後なので、同じ乱数を使っていても平均されません。', sec: 8, cam: [-4, 3.8, 17], look: [20, 2.2, -2], ease: 'inout' },
      ],
      numbers: [
        ['IGN の周期', '64フレーム', 'engine.js ign()'],
        ['影 PCSS', '遮蔽探索6＋4／8／12／20点', 'shadowPCSS()、PRESETS_Q.taps'],
        ['AO', '最高で 2方向×6ステップ×両側、1/2 解像度', 'AO_FS、PRESETS_Q'],
        ['霧', '14／28／44／80 ステップ', 'PRESETS_Q.vol'],
        ['コンタクトシャドウ', '0／8／12／20 ステップ', 'PRESETS_Q.contact'],
      ],
      code: { file: 'engine.js', title: '全パスで共用する乱数', text: `float ign(vec2 p,float f){return fract(52.9829189*
  fract(dot(p+5.588238*mod(f,64.),vec2(.06711056,.00583715))));}
// AO_FS
rnd=ign(gl_FragCoord.xy,uFrame), r2=ign(gl_FragCoord.yx+31.,uFrame*1.7)
// VOL_FS・LIGHT_FS（影とコンタクトシャドウ）
rnd=ign(gl_FragCoord.xy,uFrame)` },
      refs: [
       {
        "title": "High Quality Temporal Supersampling",
        "who": "Brian Karis（Epic Games）",
        "where": "SIGGRAPH 2014, Advances in Real-Time Rendering",
        "url": "https://de45xmedrsdbp.cloudfront.net/Resources/files/TemporalAA_small-59732822.pdf",
        "same": "Halton(2,3)、最前面の動きベクトル、YCoCg、clamp ではなく clip、トーンマップ領域での混合、ノイズの始末を TAA に任せる設計。",
        "diff": "本作は箱を min/max ではなく分散から作る（Salvi）。トーンマップは輝度ではなく最大成分で割る c/(1+max(r,g,b))。揺らしは16点（資料の図は8点）。ちらつき専用の対策は無い。",
        "ok": true
       },
       {
        "title": "Interleaved Gradient Noise: A Different Kind of Low Discrepancy Sequence",
        "who": "demofox",
        "where": "The blog at the bottom of the sea（2022）",
        "url": "https://blog.demofox.org/2022/01/01/interleaved-gradient-noise-a-different-kind-of-low-discrepancy-sequence/",
        "same": "本作の ign() と、定数も時間のずらし（5.588238×(frame mod 64)）も同じ。影・AO・霧・LOD のディザ・被写界深度・動きぼけの乱数に使う。",
        "diff": "最終段の階調のディザにも同じ関数を使う。blue noise のテクスチャは持たない。",
        "ok": true
       },
       {
        "title": "Depth-aware upsampling（thoughtdumpspace）",
        "who": "Mikkel Gjoel",
        "where": "個人サイト",
        "url": "https://pixelmager.github.io/depth_aware_upsampling/upsampling",
        "same": "深度差の逆数の重み+4点。",
        "diff": "本作は双線形の4点を固定で使い、乱数で散らさない。そのため、この資料の言う「近傍が4値しか無く TAA が履歴を捨てる」弱点が、そのまま当てはまる。",
        "ok": true
       }
      ],
      limits: 'AO（1/2 解像度）と霧にも空間方向のデノイズを掛けていない。素早いパン、火花の直後、葉の揺れでは粒が見える。霧は 1/2 解像度を固定の4点で引き伸ばすので、近傍 3×3 の値の幅が狭く、TAA が履歴を捨てやすい。空間デノイザーを足せば改善するが、いまは入れていない。',
    },
    {
      id: '7-3', title: 'モーションブラー', question: '速い刀や馬の、輪郭の外側へどうやってぶれを流すのか',
      answer: '自分の速度だけでなく、まわり8点の速い手前の物の速度も拾う。止まっている背景の画素も、通り過ぎる物の向きにぼかす',
      scene: { t: 8.6, at: [-2624, -248], cam: [-16, 1.9, 9], look: [10, 1.8, -5], fov: 36, play: true, rate: 1, weather: null },
      beats: [
        { lead: '速い物は、尾を引いて流れて写る', text: 'シャッター時間はおよそ10.5ミリ秒に固定しています。フレームレートが変わっても、ぶれの長さは変わりません。', sec: 7, cam: [-13, 1.8, 8], look: [10, 1.8, -5] },
        { lead: '1画素ごとに、動いた向きを持っている', text: '矢印は G-buffer の動きベクトル。1フレームの移動量を伸ばして描いています。兵は前フレームの姿勢から求めるので、腕や槍も別々の向きを持ちます。', sec: 11, cam: [-10, 1.8, 10], look: [10, 1.8, -5], ease: 'inout', show: { pass: 'k7velocity' }, legend: [['遅い（1画素/フレーム前後）', CYAN], ['速い（1080p 換算で14画素以上）', ORANGE], ['速度 0。空もここに入る', GRAY]], note: '矢印の長さは1フレームの移動量の5倍' },
        { lead: '輪郭の外にも、ぶれを流す', text: '水色は自分の速度でぼかす画素、橙は近くの速い物の速度を借りた画素です。画面の高さの0.7%と1.6%の2つの輪から8点を読み、手前にある物だけを採ります。', sec: 11, cam: [-7, 1.8, 10], look: [12, 1.8, -5], ease: 'inout', show: { pass: 'k7neigh' }, legend: [['自分の速度でぼかす', CYAN], ['近くの速い物の速度を借りる', ORANGE], ['ほぼ止まっている', GRAY]] },
        { lead: 'シャッターを開くと、ぶれが伸びる', text: '選んだ速度に沿って11点を集めます。長さは画面の高さの3.5%で止めます。ツマミは本編のシャッター時間に対する倍率です。動かしてみてください。', sec: 12, cam: [-4, 1.8, 10], look: [14, 1.8, -5], ease: 'linear', sweep: { knob: 'k7shutter', from: 0, to: 4 }, knobs: ['k7shutter'] },
        { lead: 'シャッターを戻すと、動きだけが残る', text: '限界もあります。11点は深度を見ずに混ぜるので、速い物の手前に止まっている物まで滲みます。空には速度を書かないため、カメラを振っても空はぶれません。', sec: 9, cam: [-14, 2.8, 12], look: [12, 1.8, -5], ease: 'inout' },
      ],
      numbers: [
        ['シャッター時間', '10.5 ms（uK = min(1.1, 0.0105/dt)）。60fps で 0.63 フレーム分', 'engine.js render()'],
        ['サンプル数', '11（MBN）', 'Engine p.mb'],
        ['近傍の探索', '8点、半径は画面高の 0.7% と 1.6% を交互', 'MB_FS'],
        ['最大の長さ', '画面高の 3.5%（1080p で 37.8 px）', 'MB_FS'],
        ['処理を省く長さ', '0.8 px 未満', 'MB_FS'],
      ],
      code: { file: 'engine.js', title: '近傍の最大速度', text: `for(int i=0;i<8;i++){ float a=(float(i)+r)*.7854;
  vec2 q=vUv+vec2(cos(a),sin(a))*uRes.y*(i%2==0?.007:.016)/uRes;
  vec2 w=textureLod(tG2,q,0.).xy; float l=dot(w,w);
  if(l>m*1.4&&textureLod(tDepth,q,0.).r<=d0+.0005){m=l;best=w;} }
vec2 s=best*uK; float L=length(s*uRes); s*=min(1.,uRes.y*.035/max(L,1e-3));` },
      refs: [
       {
        "title": "A Fast and Stable Feature-Aware Motion Blur Filter",
        "who": "Jean-Philippe Guertin, Morgan McGuire, Derek Nowrouzezahrai",
        "where": "High Performance Graphics 2014",
        "url": "https://mail.casual-effects.com/research/Guertin2014MotionBlur/Guertin2014MotionBlur-small.pdf",
        "same": "物の輪郭の外までぼけを出すために、周囲の最も速い動きを使う。",
        "diff": "本作はタイルのパスを持たず、画素の周り8点だけを見て、手前にある速い動きを選ぶ。1方向11点で、前後の重み付けも無い。取りこぼしはあるが、パスが1つで済む。",
        "ok": true
       },
       {
        "title": "Next Generation Post Processing in Call of Duty: Advanced Warfare",
        "who": "Jorge Jimenez（Activision Blizzard）",
        "where": "SIGGRAPH 2014, Advances in Real-Time Rendering",
        "url": "https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/",
        "same": "閾値の無い段階的な縮小・拡大という構成（本作は6段）、IGN。",
        "diff": "縮小のフィルターなど細部は、本体を読むまで断定しない。本作の縮小は 1.2 画素間隔の 3×3 テント、拡大も 3×3 テント、初段だけ輝度の重み。",
        "ok": false
       }
      ],
      limits: '探索が届くのは画面高の 1.6% まで（1080p で 17px）。それより太くぶれる物の外側は途切れる。乱数で開始位置をずらすが TAA の後なので、粒が残る。速度を書かない半透明には自分のぶれが付かない。',
    },
    {
      id: '7-4', title: '被写界深度', question: '1パスの gather で、ピントの合った縁へ背景をにじませずにぼかせるか',
      answer: '黄金角の円盤で集め、奥のサンプルの半径を中心の 1.5 倍で頭打ちにする。にじみは抑えられるが、前ボケの縁は近似のまま',
      scene: { t: 9.0, at: 'lead:ishida', rel: true, cam: [1.8, 2.0, 5.4], look: [0, 1.75, 0], fov: 26, play: true, rate: 1, weather: null },
      beats: [
        { lead: '見せたい人だけに、ピントを合わせる', text: '注視点までの距離をピントとし、カメラが150m以上離れると効果は0になります。会話の寄りだけは、ぼけを強くしています。', sec: 7, cam: [1.6, 1.95, 4.8], look: [0, 1.75, 0], anim: () => X.dof(.40) },
        { lead: '距離から、ぼけの半径を決める', text: '橙がピントより手前、水色が奥、素の色がピントの合った所。濃いほど半径が大きくなります。奥は 1−f/d の形なので、遠くても絞りで決まる値に落ち着きます。', sec: 11, cam: [1.4, 1.9, 4.5], look: [0, 1.75, 0], show: { pass: 'k7coc' }, draw: 'k7cocKey', legend: COCL, anim: () => X.dof(.40) },
        { lead: 'ピントを、手前から奥へ送る', text: '同じ構図のまま、ピントの距離だけを動かしています。橙と水色の境目が、地面の上を奥へ走ります。', sec: 11, cam: [1.2, 1.9, 4.4], look: [0, 1.75, 0], show: { pass: 'k7coc', split: .5, label: ['完成画', 'CoC の半径'] }, draw: 'k7cocKey', legend: COCL, anim: (kit, k) => { X.dof(.40); X.focus(2.2 * (60 / 2.2) ** ez(k)); } },
        { lead: '黄金角で並べた点が、円をむらなく埋める', text: '半径は √((i+0.5)/N)、角度は 2.39996 ラジアンずつ。これで40点が円盤に均一に散ります。画素ごとに円を回転させ、縞を粒に変えます。', sec: 11, cam: [1.0, 1.9, 4.2], look: [0, 1.75, 0], draw: 'k7vogel', anim: (kit, k) => { X.dof(.40); X.vog = k; } },
        { lead: '絞りを開くと、背景が溶ける', text: 'ツマミは本編の絞りの値。寄りの会話は0.40、通常は0.24です。1まで開いても半径は画面高の1.4%で止まります。動かしてみてください。', sec: 11, cam: [.8, 1.9, 4.0], look: [0, 1.75, 0], sweep: { knob: 'k7aper', from: 0, to: 1 }, knobs: ['k7aper', 'k7focus'] },
        { lead: 'ピントの外まで含めて、一枚の画', text: '全域を1回の gather で済ませるため、前ボケの裏に隠れた背景は復元できません。手前の大きくぼけた物の縁は、硬く残ることがあります。', sec: 7, cam: [2.4, 2.4, 7], look: [0, 1.75, 0], ease: 'inout', anim: () => X.dof(.40) },
      ],
      numbers: [
        ['サンプル数', '高24、最高40、極64', 'PRESETS_Q.dof'],
        ['最大半径', '画面高の 1.4%（1080p で 15.1 px）', 'coc()'],
        ['絞り', '通常 0.24、武将の寄り 0.40、予告編と名場面 0.30×カットごとの値', 'main.js draw()'],
        ['距離による減衰', '注視点まで 14m→150m で 0 へ', 'main.js draw()'],
        ['背景サンプルの頭打ち', '中心の CoC × 1.5', 'DOF_FS'],
        ['明るい点の重み', '1＋0.12×min(輝度, 6)', 'DOF_FS'],
      ],
      code: { file: 'engine.js', title: '円盤の gather', text: `float coc(float d){return clamp((1.-uFocus/max(d,.1))*uAper,-1.,1.)*uRes.y*.014;}
…
float r=sqrt((float(i)+.5)/float(DOFN))*R,a=float(i)*2.399963+rot;
vec2 q=vUv+vec2(cos(a),sin(a))*r/uRes; float d=zz(q),k=abs(coc(d));
if(d>d0)k=min(k,r0*1.5); float m=smoothstep(r-.7,r+.7,k);
vec3 c=textureLod(tCol,q,0.).rgb; m*=1.+min(dot(c,vec3(.33)),6.)*.12; s+=c*m; w+=m;` },
      refs: [
       {
        "title": "Bokeh depth of field in a single pass",
        "who": "Dennis Gustafsson",
        "where": "Voxagon Blog（2018）",
        "url": "https://blog.voxagon.se/2018/05/04/bokeh-depth-of-field-in-single-pass.html",
        "same": "黄金角の配置、「サンプルの錯乱円がここまで届くか」を smoothstep で判定、奥のサンプルの錯乱円を中心の大きさで制限。",
        "diff": "本作は 24/40/64点に固定し、螺旋を画素ごと・フレームごとに回す。TAA より後段なので、このノイズは均されずに残る。奥のサンプルの制限は1.5倍。届かないサンプルは平均で埋めず捨てる。明るい点を少し重くする。",
        "ok": true
       }
      ],
      limits: '深度と色を同じ解像度で1点ずつ読むので、2＋2N 回の読み取りになる。絞り羽根の形やハイライトの玉ぼけは作っていない。TAA の後に毎フレーム回転を変えるので、大きなぼけの中に粒が残る。',
    },
    {
      id: '7-5', title: 'ブルーム', question: '閾値で明るい所を抜かずに、光のにじみをどう作るか',
      answer: '画面全体を6段に縮め、小さい段から足し戻して 7.5% だけ混ぜる。HDR なので、明るい所だけが目に見えてにじむ',
      scene: { t: 7.6, at: [-2596, -1298], cam: [2.4, 2.2, 7.4], look: [0, 1.0, -1], fov: 44, play: true, rate: 1, weather: null },
      beats: [
        { lead: '夜明けの篝火が、霧ににじむ', text: '炎の周りの光は、霧の散乱とブルームの両方で出ています。この章ではブルームの分だけを取り出します。', sec: 7, cam: [1.7, 2.1, 6.2], look: [0, 1.0, -1] },
        { lead: '画面を、半分ずつ6回縮める', text: '左端が元の HDR、右へ1/2、1/4…1/64。3×3 の重み付き平均で縮めます。最初の段だけは 1/(1+最大成分) の重みを掛け、1画素の強い光が点滅するのを防ぎます。', sec: 12, cam: [1.2, 2.0, 5.6], look: [0, 1.0, -1], ease: 'linear', show: { pass: 'k7mips' }, draw: 'k7mipKey', anim: (kit, k) => X.open(k * 2) },
        { lead: '小さい段から順に、ぼかして足し戻す', text: 'バイリニアの 3×3 テントで拡大し、0.92 を掛けて一つ上の段へ加えます。大きな段ほど細い光、小さな段ほど広い光を受け持ちます。ここに出しているのは足し終えた 1/2 の段です。', sec: 11, cam: [.8, 2.0, 5.2], look: [0, 1.0, -1], ease: 'linear', show: { pass: 'k7bloomOnly', split: .5, label: ['完成画', 'ブルームだけ（混合前）'] }, draw: 'k7bloomKey' },
        { lead: '混ぜる量を変えると、空気が変わる', text: '閾値は使わず、元の画と7.5%で線形に混ぜます。明るくない所では元の画とほぼ同じ色なので、変化が見えません。0から30%まで動かしています。動かしてみてください。', sec: 12, cam: [.4, 2.0, 4.8], look: [0, 1.0, -1], ease: 'linear', sweep: { knob: 'k7bloom', from: 0, to: .3 }, knobs: ['k7bloom'] },
        { lead: '本編の7.5%に戻した画', text: '6段を足して6で割るため、一様な明るさの面では元の0.82倍になります。混ぜた後の画は最大で約1.3%暗くなりますが、自動露出より後の補正はしていません。', sec: 8, cam: [1.8, 2.8, 7.6], look: [0, 1.0, -1], ease: 'inout' },
      ],
      numbers: [
        ['段数', '縮小6、拡大5', 'engine.js makeBufs()'],
        ['縮小のタップ', '3×3（重み 1-2-1）、間隔 1.2 px、上限 200', 'DOWN_FS'],
        ['拡大のタップ', '3×3 テント、段ごとに ×0.92', 'UP_FS'],
        ['混合率', '0.075（合計を6で割ってから）', 'post()、FINAL_FS'],
        ['一様な面での倍率', '(1−0.92⁶)/(1−0.92)/6 = 0.82', '式からの計算'],
      ],
      code: { file: 'engine.js', title: '縮小と拡大', text: `// DOWN_FS
vec3 c=min(textureLod(tCol,vUv+vec2(x,y)*uPx*1.2,0.).rgb,vec3(200.));
float k=(x==0?2.:1.)*(y==0?2.:1.); if(uFirst>.5)k/=1.+max(c.r,max(c.g,c.b));
// UP_FS
s+=textureLod(tCol,vUv+vec2(x,y)*uPx,0.).rgb*((x==0?2.:1.)*(y==0?2.:1.));
o=vec4(textureLod(tHi,vUv,0.).rgb+s/16.*.92,1.);
// FINAL_FS
c=mix(c,textureLod(tBloom,vUv,0.).rgb/6.,uBloomK);` },
      refs: [
       {
        "title": "Physically Based Bloom",
        "who": "Alexander Christensen",
        "where": "LearnOpenGL Guest Articles（2022）",
        "url": "https://learnopengl.com/Guest-Articles/2022/Phys.-Based-Bloom",
        "same": "閾値なし・初段だけ輝度の重み・3×3 テントの拡大（1-2-1）・線形補間で混ぜる（本作 .075）。",
        "diff": "縮小は13点ではなく、1.2画素間隔の 3×3 テント（9点）。拡大は毎段 .92 を掛けて足す。",
        "ok": true
       },
       {
        "title": "Tone mapping",
        "who": "Brian Karis",
        "where": "Graphic Rants（個人ブログ）（2013）",
        "url": "https://graphicrants.blogspot.com/2013/12/tone-mapping.html",
        "same": "TAA の混合とブルーム初段の両方で、明るさの逆数の重みを使う。",
        "diff": "本作は輝度ではなく最大成分 max(r,g,b)。ブルームでは4画素の組ごとではなく、9点それぞれに重みを掛ける。",
        "ok": true
       },
       {
        "title": "Next Generation Post Processing in Call of Duty: Advanced Warfare",
        "who": "Jorge Jimenez（Activision Blizzard）",
        "where": "SIGGRAPH 2014, Advances in Real-Time Rendering",
        "url": "https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/",
        "same": "閾値の無い段階的な縮小・拡大という構成（本作は6段）、IGN。",
        "diff": "縮小のフィルターなど細部は、本体を読むまで断定しない。本作の縮小は 1.2 画素間隔の 3×3 テント、拡大も 3×3 テント、初段だけ輝度の重み。",
        "ok": false
       }
      ],
      limits: '9タップの縮小は13タップより折り返しが出やすく、細い光が動くと小さい段で揺れる。0.92 と 1/6 は見た目で決めた値で、エネルギーは保存していない。',
    },
    {
      id: '7-6', title: '自動露出', question: '空を見上げても森を見下ろしても、明るさが破綻しないのはなぜか',
      answer: '1/32 に縮めた画を64点だけ読み、対数平均から目標の露出を求め、0.6秒ほどの時定数で追いかける',
      scene: { t: 10, at: [-2517, -1179], cam: [-24, 4.8, 14], look: [20, 1.6, -10], fov: 44, play: true, rate: 1, weather: null },
      beats: [
        { lead: '空から地面へ。明るさが追いついてくる', text: '空を見上げてから地面へ向けます。露出は即座には変わらず、目が慣れるように遅れて付いてきます。', sec: 9, cam: [-22, 4.7, 13], look: [20, 1.0, -10], draw: 'k7expo', anim: (kit, k) => X.tilt(k < .35 ? 1 : 1 - ez((k - .35) * 6)) },
        { lead: '測るのは、画面でたった64点', text: 'ブルームの 1/32 の段を、8×8 の点で読みます。円の大きさが重みで、中央が大きく隅が小さい。点の中の明るさが実際に測っている値です。', sec: 11, cam: [-19, 4.6, 12], look: [20, 1.0, -10], ease: 'linear', show: { pass: 'k7meter' }, draw: 'k7meterKey' },
        { lead: '目標へ、1秒で8割まで近づく', text: '水色が今のフレームの目標、橙が実際に使う露出です。対数平均なので、太陽や炎が数点を占めても全体は引きずられません。', sec: 13, cam: [-16, 4.5, 11], look: [20, 1.0, -10], ease: 'linear', draw: 'k7expo', anim: (kit, k) => X.tilt(.5 - .5 * Math.cos(k * Math.PI * 4)) },
        { lead: '追いつく速さを変えてみる', text: 'ツマミは追従の速さで、本編は毎秒1.6。0に近づけると明るさが固まり、大きくすると画面を振るたびに明滅します。動かしてみてください。', sec: 13, cam: [-14, 4.5, 10], look: [20, 1.0, -10], ease: 'linear', draw: 'k7expo', sweep: { knob: 'k7speed', from: .2, to: 12 }, knobs: ['k7speed', 'k7bias'], anim: (kit, k) => X.tilt(.5 - .5 * Math.cos(k * Math.PI * 6)) },
        { lead: 'どこを向いても、見える明るさに収まる', text: '目標は 0.165÷対数平均を0.04〜0.55に収めた値。ヒストグラムで上下を捨てる方式ではないので、空が半分を占めると地面は暗めになります。', sec: 7, cam: [-22, 5.0, 15], look: [20, 1.0, -10], ease: 'inout' },
      ],
      numbers: [
        ['入力', 'ブルームの5段目（1/32）を 8×8 点、バイリニア', 'engine.js post()、EXPO_FS'],
        ['重み', '1−0.6×中心からの距離（点の位置で中央 0.95、隅 0.63）', 'EXPO_FS'],
        ['目標', 'clamp(0.165/exp(対数平均), 0.04, 0.55)', 'EXPO_FS'],
        ['追従', '1−exp(−1.6 dt)、時定数 0.625 秒', 'post()'],
        ['仕上げでの倍率', '×1.75、周辺減光 1−0.42 r²', 'FINAL_FS'],
        ['出力', '1×1・RGBA32F を2枚、交互に使う', 'Engine.expo'],
      ],
      code: { file: 'engine.js', title: 'EXPO_FS（全文）', text: `float s=0.,w=0.;
for(int y=0;y<8;y++)for(int x=0;x<8;x++){ vec2 q=(vec2(x,y)+.5)/8.; float k=1.-.6*length(q-.5);
  s+=log(max(dot(textureLod(tCol,q,0.).rgb,vec3(.21,.72,.07)),1e-3))*k; w+=k; }
float e=clamp(.165/exp(s/w),.04,.55)*uBias, p=textureLod(tPrev,vec2(.5),0.).r;
o=vec4(p<=0.?e:mix(p,e,uK));` },
      refs: [],
      limits: '空と地面を区別しないので、逆光では手前が沈む。明るくなる時と暗くなる時の速さは同じ。CPU へは読み戻さず、露出は GPU の中だけで回る（このグラフは解説のためだけに読み戻している）。',
    },
    {
      id: '7-7', title: '仕上げの1パス', question: 'HDR のリニアな値を、どの順番で表示色に変えるのか',
      answer: 'シャープ、ブルーム、露出、彩度、コントラスト、色温度、ACES、ガンマ、ディザを1本のシェーダーで順に掛ける',
      scene: { t: 13, at: [-2958, -105], cam: [-20, 4.6, -12], look: [18, 2.8, 8], fov: 34, play: true, rate: 1, weather: null },
      beats: [
        { lead: '色を決めているのは、最後の1パス', text: 'ここまではすべてリニアの HDR です。最後のパスは描画バッファの解像度で走り、8bit の表示色を書きます。', sec: 6, cam: [-18, 4.5, -11], look: [18, 2.6, 8] },
        { lead: '一段ずつ、左から塗り替わる', text: '露出だけの画から始め、処理を1つずつ足しています。画面の境目より左が、新しい段を足した側です。いちばん大きく変わるのは ACES で、白く飛んでいた所に階調が戻ります。', sec: 26, cam: [-12, 4.3, -8], look: [20, 2.6, 8], ease: 'linear', variant: ['k7fin'], knobs: ['k7step'], draw: 'k7step', anim: (kit, k) => X.step(k * 9.2) },
        { lead: 'シャープは、隣の画素の範囲を越えない', text: 'TAA で甘くなった分を、十字の5点で起こします。結果を近傍の最小の0.85倍から最大の1.12倍に収めるので、縁に白い線が出ません。ツマミで強さを変えられます。', sec: 11, cam: [-10.5, 4.3, -7], look: [20, 2.6, 8], show: { pass: 'k7loupe' }, draw: 'k7sharpKey', sweep: { knob: 'k7sharp', from: 0, to: 2 }, knobs: ['k7sharp'], anim: (kit, k) => X.loupe(.32, .52, 6, .60, 1) },
        { lead: '予告編だけは、映画の色にしている', text: '予告編の一部のカットは、日なたを暖色、日かげを寒色へ寄せ、暗部を持ち上げ、にじみと粒子を足します。本編の操作画面では使いません。', sec: 12, cam: [-9, 4.4, -6], look: [20, 2.6, 8], ease: 'linear', sweep: { knob: 'k7film', from: 0, to: 1 }, knobs: ['k7film'], note: '同じフレームで、色の式だけを切り替えています' },
        { lead: '最後の1/255に、わざと粒を足す', text: '8bit の段差が空に縞を作らないよう、±1.25/255 の乱数を足して終わります。これが、いま見ている画です。', sec: 7, cam: [-18, 4.6, -13], look: [18, 2.6, 8], ease: 'inout' },
      ],
      numbers: [
        ['シャープ', '0.55×0.25×（4c−上下左右）、[0.85×最小, 1.12×最大] に収める', 'FINAL_FS、Engine p.final'],
        ['彩度・コントラスト', '×1.10、0.18 を軸に ^1.13', 'FINAL_FS'],
        ['色温度 uWarm', '0.35＋0.4×朝＋0.8×夕。予告編の日没のカットは 3.4', 'main.js updateEnvironment()、1フレームの処理'],
        ['トーンマップ', 'ACES RRT+ODT の近似（Stephen Hill の当てはめ）', 'FINAL_FS aces()'],
        ['ガンマ', '1/2.2 の累乗（sRGB の区分関数ではない）', 'FINAL_FS'],
        ['ディザ', 'IGN、全幅 2.5/255', 'FINAL_FS'],
        ['予告編 uFilm', '(1, 0.35, 0.35, 0.0002〜0.0010)：色調・光の柔らかさ・汚れ・空気。露出 ×1.10、コントラスト ^1.09、粒子 0.022', 'pvlist.js、FINAL_FS、post()'],
      ],
      code: { file: 'engine.js', title: '表示色への変換', text: `c=mix(c,textureLod(tBloom,vUv,0.).rgb/6.,uBloomK);
float ex=…; c*=ex*1.75*(1.-dot(q,q)*.42);
c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.10);
c=.18*pow(max(c,0.)/.18,vec3(mix(1.13,1.09,uFilm.x)));
c*=mix(vec3(1),vec3(1.045,1.,.94),uWarm); c=aces(c);
c=pow(c,vec3(1./2.2)); c+=(ign(gl_FragCoord.xy,uFrame)-.5)/255.*2.5;` },
      refs: [
       {
        "title": "ACES.hlsl（BakingLab）",
        "who": "Stephen Hill（実装。BakingLab は Matt Pettineo と David Neubelt）",
        "where": "GitHub: TheRealMJP/BakingLab（MIT）",
        "url": "https://github.com/TheRealMJP/BakingLab/blob/master/BakingLab/ACES.hlsl",
        "same": "本作の aces() は、2つの行列も有理式の定数もこれと同じ。",
        "diff": "本作はこの前に、露出、色調の補正、.18 を支点にしたコントラスト、色温度を掛ける。出力の符号化は sRGB の区分式ではなく 1/2.2 乗。",
        "ok": true
       },
       {
        "title": "Interleaved Gradient Noise: A Different Kind of Low Discrepancy Sequence",
        "who": "demofox",
        "where": "The blog at the bottom of the sea（2022）",
        "url": "https://blog.demofox.org/2022/01/01/interleaved-gradient-noise-a-different-kind-of-low-discrepancy-sequence/",
        "same": "本作の ign() と、定数も時間のずらし（5.588238×(frame mod 64)）も同じ。影・AO・霧・LOD のディザ・被写界深度・動きぼけの乱数に使う。",
        "diff": "最終段の階調のディザにも同じ関数を使う。blue noise のテクスチャは持たない。",
        "ok": true
       }
      ],
      limits: 'グレーディングは式で書いてあり、LUT は使っていない。シャープは露出の前の HDR で掛けるので、明暗差の大きい縁ほど強く効く。表示は sRGB の SDR だけで、広色域と HDR 出力には対応していない。',
    },
    {
      id: '7-8', title: '画素より細い矢', question: '太さ8.4mmの矢は、少し離れると1画素より細い。消えたりちらついたりさせずに描けるか',
      answer: '描く幅は画素で止め、覆っている割合をアルファへ回す。TAA とピントの後に重ねれば、積算で薄まらない',
      scene: { t: 8.6, at: [-2509, -218], cam: [-38, 4.4, 36], look: [4, 9, 30], fov: 40, play: true, rate: .6, slow: .35, weather: null },
      beats: [
        { lead: '空を渡る、画素より細い矢', text: '矢は1本ずつ、頂点シェーダーが時刻から放物線を解いて置いています。矢柄の太さは8.4ミリです。', sec: 7, cam: [-36, 4.3, 35.5], look: [4, 9, 30] },
        { lead: 'そのままの太さだと、途切れて消える', text: '実寸の板として描いた場合です。画素の中心が板に入った所しか塗られないので、矢は点線になり、動くとちらつきます。', sec: 10, cam: [-34, 4.2, 35], look: [4, 9, 30], show: { pass: 'k7zoom' }, draw: 'k7arrowKey', anim: (kit, k) => { X.arrow(0); X.trackOn = true; } },
        { lead: '画素を何割覆うかを、式で求める', text: '矢の幅と画素の幅の重なりを計算し、割合をアルファへ回します。描く板は最低でも1画素ぶん広げるので、必ずどこかの画素に当たります。', sec: 13, cam: [-33, 4.2, 34.6], look: [4, 9, 30], draw: 'k7cover', anim: () => X.arrow(2) },
        { lead: 'TAA の前に描くと、履歴に負けて薄まる', text: '同じ矢を TAA の前へ移しました。矢は速度を書かないので、毎フレーム別の画素に来ます。履歴が「無い」側へ引くため、α の分しか残りません。', sec: 11, cam: [-32, 4.2, 34.2], look: [4, 9, 30], show: { pass: 'k7zoom' }, draw: 'k7arrowKey', anim: (kit, k) => { X.arrow(1); X.trackOn = true; } },
        { lead: '後に描けば、一本ずつ見える', text: 'TAA と被写界深度の後に重ね、霧は透過率だけをアルファに掛けます。矢までの距離と背景までの距離の比を指数にして、途中までの霧に直します。', sec: 11, cam: [-31, 4.2, 33.8], look: [4, 9, 30], show: { pass: 'k7zoom' }, draw: 'k7arrowKey', knobs: ['k7arrow'], anim: (kit, k) => { X.arrow(2); X.trackOn = true; } },
        { lead: '細くても、ちゃんとそこにある', text: '見やすさのため、被覆率は0.62乗して持ち上げています。物理的に正しい濃さより、少し濃い矢です。', sec: 7, cam: [-40, 6, 38], look: [4, 9, 30], ease: 'inout' },
      ],
      numbers: [
        ['矢柄の直径', '8.4 mm（半径 0.0042 m）', 'troops.js arrow'],
        ['描く板の半幅', '0.032 m×体格＋1画素', 'troops.js arrow'],
        ['矢の速さ', '34〜42 m/s、仰角 0.20〜0.42 rad、寿命 2.7 秒', 'troops.js arrow'],
        ['見やすさの補正', '被覆率^0.62', 'troops.js arrow'],
        ['描く距離', '隊までの距離 500 m 未満', 'troops.js T.flash()'],
        ['本数の上限', '9,000', 'troops.js FN'],
      ],
      code: { file: 'troops.js', title: '被覆率と霧', text: `float cover(float hw){ return clamp((min(hw,fu.y+px*.5)-max(-hw,fu.y-px*.5))/px,0.,1.); }
// 頂点側：その距離での 1 画素の幅
px=max(1e-4,vZ*2./(projectionMatrix[1][1]*uRes.y)); float w=.032*S+px;
// 霧：背景までの透過率を、矢までの距離の割合で累乗する
float T=pow(clamp(texture(tVolT,gl_FragCoord.xy/uRes).a,.001,1.),clamp(vZ/max(z,1.),0.,1.));
al=pow(al,.62)*k*T; if(al<.004) discard; o=vec4(c*(…)*al,al);` },
      refs: [
       {
        "title": "Graphics gems for games: Findings from Avalanche Studios",
        "who": "Emil Persson（Avalanche Studios）",
        "where": "SIGGRAPH 2012, Advances in Real-Time Rendering",
        "url": "https://www.humus.name/Articles/Persson_GraphicsGemsForGames.pdf",
        "same": "",
        "diff": "本文は未読。細い線の AA という主題だけを確認",
        "ok": false
       }
      ],
      limits: '背景が空の時は深度が遠方の面になるので、霧の指数がほぼ0になり、矢に霧が掛からない。TAA のジッタが残った投影行列で描くため、位置は最大0.5画素ゆれる。軽量画質は動きぼけと被写界深度が無く、矢が TAA の履歴に直接書かれて尾を引く。',
    },
  ],

  setup(kit) {
    const { eng, U, camera, troops, heightAt } = kit.g, p = eng.p, V = (get) => ({ get value() { return get(); }, set value(v) {} }), K = (v) => ({ value: v });
    const fu = p.final.u, u = { open: K(1), lp: K(new (kit.g.T3.Vector4)(.35, .5, 8, .6)), pair: K(0), gain: K(5), bk: K(1), step: K(8), fix: K(.10) };
    const base = { k7Mb: V(() => (eng.Q.contact ? eng.b.mb : eng.b.hist[eng.b.hi]).texture), k7Src: V(() => fu.tCol.value), k7Exp: V(() => eng.expo[1].texture), k7Fix: u.fix, k7Warm: fu.uWarm };
    const mips = Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => ['k7M' + i, V(() => eng.b.mips[i].texture)]));
    const own = { slit: { k7Open: u.open }, loupe: { k7Lp: u.lp, k7Pair: u.pair }, velocity: { k7Gain: u.gain }, coc: { k7Focus: V(() => eng.focus), k7Aper: V(() => eng.dofK) }, mips: { ...mips, k7Open: u.open }, bloomOnly: { k7Bk: u.bk }, meter: { k7M4: mips.k7M4 }, zoom: { k7Lp: V(() => { if (X.trackOn) X.track(); return u.lp.value; }) } };
    for (const n in PASS) kit.pass('k7' + n, PASS[n], { ...base, ...(own[n] ?? {}) });

    // ── 本編のシェーダーを一部だけ変えた版
    kit.variant('k7clipA', 'taa', [['sat(sp/24.))))),1.);', 'sat(sp/24.))))),ma);']]);
    kit.variant('k7expoT', 'expo', [['o=vec4(p<=0.?e:mix(p,e,uK));', 'o=vec4(p<=0.?e:mix(p,e,uK),e,s/w,1.);']]);
    kit.variant('k7fin', 'final', FIN, { uniforms: { k7S: u.step } });

    // ── 値を押さえる所
    const P = { alpha: pin(p.taa.u.uAlpha, 'value'), reset: pin(p.taa.u.uReset, 'value'), uk: pin(p.mb.u.uK, 'value'), bk: pin(fu.uBloomK, 'value'), ek: pin(p.expo.u.uK, 'value'), dofK: pin(eng, 'dofK'), focus: pin(eng, 'focus') };
    X.pins = P; X.vog = 0;
    X.open = (k) => { u.open.value = k >= 1 ? 1.2 : ez(k) * 1.06; };
    X.loupe = (x, y, z, at, pair) => { u.lp.value.set(x, y, z, at); u.pair.value = pair; };
    // anim からの指定は、読者がツマミに触ったら引っ込める
    let live = false; X.hand = false; const own1 = (f) => (v) => { if (!X.hand && live) f(v); };
    X.alpha = own1((v) => P.alpha.set(v)); X.dof = own1((v) => P.dofK.set(v)); X.focus = own1((v) => P.focus.set(v)); X.step = own1((v) => { u.step.value = clamp(v, 0, 8); }); X.ex = () => (hist.at(-1)?.[1] ?? .1) * 1.75;
    // ツマミの set。章の外では必ず本編の値へ戻す
    const put = (q, same) => (v) => { X.hand = true; if (!live || same?.(v)) q.off(); else q.set(v); };

    // ── 矢：同じ形のまま、実寸の板／TAA の前／本編 を入れ替える
    const arrow = eng.late.children.find((m) => /float cover\(/.test(m.material?.fragmentShader ?? '')), matA = arrow?.material; let naive = null, mode = 2;
    X.arrow = (m) => { if (!arrow || m === mode) return; mode = m;
      if (m === 0 && !naive) { naive = matA.clone(); naive.uniforms = matA.uniforms; naive.vertexShader = O.vs; const r = (k, a, b) => { if (!naive[k].includes(a)) throw new Error('矢の置き換え先が無い ' + a); naive[k] = naive[k].replace(a, b); }; r('vertexShader', 'float w=.032*S+px;', 'float w=.0042*S;'); r('fragmentShader', 'return clamp((min(hw,fu.y+px*.5)-max(-hw,fu.y-px*.5))/px,0.,1.);', 'return 1.;'); }
      arrow.material = m === 0 ? naive : matA; (m === 1 ? eng.fx : eng.late).add(arrow); };
    // 画面の中で見やすい矢を1本選んで、拡大鏡で追う。軌道の式は troops.js の頂点シェーダーと同じ
    X.track = () => { const q = X.pick?.(); if (q) { const a = u.lp.value; a.set(q[0], q[1], 9, .74); } };
    // 個別に動く弓兵から計算する。sin の乱数は CPU と GPU で合わないので、この章の間だけ両方で同じ値になる乱数へ替える
    const O = { vs: matA.vertexShader }, clipY = +(matA.vertexShader.match(/abs\(C2\.x-([\d.]+)\)/)?.[1] ?? NaN), loose = +(matA.vertexShader.match(/C2\.y-([\d.]+)/)?.[1] ?? 3.05), G1 = ['h1(iid*.37)', 'fract(mod(iid,997.)*.6180340)'], G2 = ['h1(iid*.91)', 'fract(mod(iid,991.)*.7548777)'];
    if (arrow) { for (const [a, b] of [G1, G2]) { if (!O.vs.includes(a)) throw new Error('矢の乱数が見つからない'); O.vs = O.vs.replace(a, b); } O.off = matA.vertexShader; }
    X.same = (on) => { if (!arrow) return; const v = on ? O.vs : O.off; if (matA.vertexShader !== v) { matA.vertexShader = v; matA.needsUpdate = true; } };
    const path = (a) => { const S = troops.U.uScale.value[2], f = (x) => x - Math.floor(x), s = f((a.id % 997) * .6180340), el = .20 + .22 * f((a.id % 991) * .7548777), t = a.ct - loose, F = [Math.sin(a.yaw), Math.cos(a.yaw)], r = [-Math.cos(a.yaw), Math.sin(a.yaw)], c = Math.cos(el), k = (s - .5) * .10, v = [F[0] * c + r[0] * k, Math.sin(el), F[1] * c + r[1] * k], n = (34 + 8 * s) / Math.hypot(...v), y = heightAt(a.x, a.z); return [a.x + F[0] * .8 * S + v[0] * n * t, y + 1.42 * S + v[1] * n * t - 4.9 * t * t, a.z + F[1] * .8 * S + v[2] * n * t]; };
    let cur = null; X.pick = () => { const W1 = innerWidth, H1 = innerHeight, see = (a) => { if (a.type !== 2 || Math.abs(a.clip - clipY) > .4 || a.ex < .9) return null; const t = a.ct - loose; if (t < .10 || t > 2.5) return null; const q = kit.project(...path(a)); return q.on && q.z > 6 && q.z < 130 && q.x > W1 * .05 && q.x < W1 * .54 && q.y > H1 * .20 && q.y < H1 * .70 ? q : null; };
      let q = cur && see(cur), fresh = false; if (!q) { cur = null; let b = -1e9; for (const a of troops.agents.all()) { const p1 = see(a); if (!p1) continue; const s = -Math.abs(p1.z - 26) - (a.ct - loose) * 12; if (s > b) { b = s; cur = a; q = p1; fresh = true; } } } X.hit = q ? q.z : 0; return q ? [q.x / W1, 1 - q.y / H1, fresh] : null; };

    // ── 露出の確認用のカメラの上下。注視点の高さだけを動かす
    X.tiltK = 0; X.tilt = (k) => { X.tiltK = k; const c = kit.g.controls.target, d = Math.hypot(c.x - camera.position.x, c.z - camera.position.z); camera.up.set(0, 1, 0); camera.lookAt(c.x, c.y + d * .62 * k, c.z); camera.updateMatrixWorld(); };

    // ── ツマミ
    const num = (n, f) => (v) => v.toFixed(n) + (f ?? '');
    kit.knob('k7alpha', { nograph: true, label: '今のフレームの重み α', min: .02, max: 1, step: .005, get: () => P.alpha.get(), set: put(P.alpha, (v) => Math.abs(v - P.alpha.raw()) < .004), fmt: num(3) });
    kit.knob('k7hist', { label: '履歴を使う', bool: true, get: () => !P.reset.on(), set: (v) => (v || !live ? P.reset.off() : P.reset.set(1)) });
    let sh = 1; kit.knob('k7shutter', { nograph: true, label: 'シャッター時間の倍率', min: 0, max: 6, step: .1, get: () => sh, set: (v) => { sh = v; if (!live || Math.abs(v - 1) < .01) P.uk.off(); else P.uk.set((r) => r * v); }, fmt: num(1, ' 倍') });
    kit.knob('k7aper', { label: '絞り dofK', min: 0, max: 1, step: .01, get: () => P.dofK.get(), set: put(P.dofK), fmt: num(2) });
    kit.knob('k7focus', { label: 'ピントの距離', min: 1.5, max: 80, step: .1, unit: 'm', get: () => P.focus.get(), set: put(P.focus), fmt: num(1, ' m') });
    kit.knob('k7bloom', { nograph: true, label: 'ブルームの混合率', min: 0, max: .5, step: .005, get: () => P.bk.get(), set: put(P.bk, (v) => Math.abs(v - .075) < .001), fmt: (v) => (v * 100).toFixed(1) + '%' });
    let sp = 1.6; kit.knob('k7speed', { nograph: true, label: '露出の追従（毎秒）', min: 0, max: 20, step: .1, get: () => sp, set: (v) => { sp = v; if (!live || Math.abs(v - 1.6) < .01) P.ek.off(); else P.ek.set((r) => (r >= 1 ? 1 : 1 - (1 - r) ** (v / 1.6))); }, fmt: num(1) });
    kit.knob('k7bias', { label: '露出の補正', min: -2, max: 2, step: .1, unit: 'EV', get: () => Math.log2(eng.expBias), set: (v) => { eng.expBias = 2 ** v; }, fmt: num(1, ' EV') });
    kit.knob('k7step', { label: '仕上げの段', min: 0, max: 8, step: .01, get: () => u.step.value, nograph: true, set: (v) => { X.hand = true; u.step.value = v; }, fmt: (v) => STEPS[Math.min(8, Math.floor(v + .02))] });
    kit.knob('k7sharp', { label: 'シャープの強さ', min: 0, max: 3, step: .05, nograph: true, get: () => fu.uSharp.value, set: (v) => { fu.uSharp.value = live ? v : .55; }, fmt: num(2) });
    // 本編は毎フレーム uFilm.set(0,0,0,0) を呼ぶ。この章の間だけ、その set が色調の値を残すようにする
    const F = U.uFilm.value, set0 = F.set; let film = 0; const setFilm = (v) => { film = v; if (v > 0) { F.set = function (x, y, z, w) { return set0.call(this, Math.max(x, film), y, z, w); }; } else delete F.set; F.x = v; };
    kit.knob('k7film', { label: '映画の色調 uFilm.x', min: 0, max: 1, step: .01, nograph: true, get: () => film, set: (v) => setFilm(live ? v : 0), fmt: num(2) });
    kit.knob('k7arrow', { label: '矢の描き方（0 実寸の板 / 1 TAA の前 / 2 本編）', min: 0, max: 2, step: 1, get: () => mode, nograph: true, set: (v) => { X.hand = true; X.arrow(live ? Math.round(v) : 2); }, fmt: (v) => ['実寸の板', '被覆率・TAA の前', '被覆率・TAA の後'][Math.round(v)] });

    const reset = (soft) => { for (const k in P) P[k].off(); X.arrow(2); X.hand = false; X.trackOn = false; u.open.value = 1.2; u.step.value = 8; u.bk.value = 1; sh = 1; sp = 1.6; fu.uSharp.value = .55; eng.expBias = 1; setFilm(0); X.tiltK = 0; if (!soft) { hist.length = 0; eng.fresh = 1; } };
    X.reset = reset;

    // ── 露出の値を PBO で読み戻す（グラフのためだけ）
    const gl = eng.r.getContext(), hist = []; let pbo = null, sync = null, buf = new Float32Array(4), wait = 0;
    const readExpo = (now) => {
      if (sync) { const s = gl.clientWaitSync(sync, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(sync); sync = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); hist.push([now, buf[0], buf[1], buf[2]]); while (hist.length > 400 || (hist[0] && now - hist[0][0] > 12)) hist.shift(); return; }
      if (wait++ % 2) return; pbo ??= (() => { const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return b; })();
      const keep = eng.r.getRenderTarget(); eng.r.setRenderTarget(eng.expo[1]); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); eng.r.setRenderTarget(keep); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); };

    // ───────── 重ねる図 ─────────
    const T = (g, s, x, y, o = {}) => { g.save(); g.font = `${o.w ?? 500} ${o.size ?? 15}px "Yu Gothic UI","Hiragino Sans",sans-serif`; g.textAlign = o.al ?? 'left'; g.textBaseline = o.base ?? 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.78)'; g.lineWidth = 4; g.strokeText(s, x, y); g.fillStyle = o.c ?? '#fff'; g.fillText(s, x, y); g.restore(); };
    const panel = (g, x, y, w, h) => kit.card(g, [x, y, w, h]), top = () => kit.safe.y;
    const swept = () => { const b = kit.beat, c = this.chapters.find((c) => c.id === b.chapter); return !!c?.beats[b.i]?.sweep; }, at = (w) => { const S = kit.safe; return swept() ? S.x + S.w - w : S.x; };
    const W = () => `${eng.b.w}×${eng.b.h}`, TOP = 118, L0 = 40;

    const SL = ['HDR（1フレーム）', 'TAA', 'モーションブラー', '被写界深度', 'ブルーム', '自動露出', '仕上げ＝出力'];
    const strips = (g, names, subs) => { const o = u.open.value; names.forEach((s, i) => { const c = (i + .5) / 7; if (c > o) return; const x = Math.max(76, (c - (.5 - TOP / g.h) * .10) * g.w); T(g, s, x, TOP, { al: 'center', size: Math.min(16, g.w / 90), w: 700, c: i === 6 ? ORANGE : '#fff' }); if (subs?.[i]) T(g, subs[i], x, TOP + 21, { al: 'center', size: Math.min(13, g.w / 110), c: '#c9d2dc' }); }); };
    kit.draw('k7slit', (g) => strips(g, SL, [W(), W(), W(), W(), '1/2〜1/64', '1/32→1×1', `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`]));
    kit.draw('k7mipKey', (g) => strips(g, ['元の HDR', '1/2', '1/4', '1/8', '1/16', '1/32', '1/64'], [W(), ...eng.b.mips.map((m) => `${m.width}×${m.height}`)]));

    // 動いているバッファをつないだ流れ図
    const FLOW = [['HDR', () => eng.b.hdr, 'RGBA16F'], ['TAA', () => eng.b.hist[eng.b.hi], 'RGBA16F ×2'], ['モーションブラー', () => eng.b.mb, 'RGBA16F'], ['被写界深度', () => eng.b.dof, 'RGBA16F'], ['1/2', () => eng.b.mips[0], 'RGBA16F'], ['1/8', () => eng.b.mips[2], 'RGBA16F'], ['1/32', () => eng.b.mips[4], 'RGBA16F'], ['1/64', () => eng.b.mips[5], 'RGBA16F']];
    kit.draw('k7flow', (g, now) => {
      const w = Math.min(250, (g.w - 120) / 4.4, (kit.safe.h - 150) / 2 * 16 / 9), h = w * eng.b.h / eng.b.w, gx = Math.min(90, (g.w - 80 - w * 4) / 3), y0 = top(), y1 = y0 + h + 62;
      FLOW.forEach(([n, get, f], i) => { const c = i % 4, x = 40 + c * (w + gx), y = i < 4 ? y0 : y1, t = get(); panel(g, x - 5, y - 5, w + 10, h + 46); kit.tex(g, t.texture, [x, y, w, h], { mode: 'hdr', gain: X.ex() * 2 }); T(g, n, x + 2, y + h + 14, { size: 14, w: 700, c: i < 4 ? CYAN : ORANGE }); T(g, `${t.width}×${t.height}  ${f}`, x + 2, y + h + 32, { size: 12, c: '#c9d2dc' }); });
      const ph = (now * .5) % 1; for (let i = 0; i < 3; i++) for (const y of [y0, y1]) { const a = 40 + i * (w + gx) + w + 7, b = a + gx - 14; kit.arrow(g, a, y + h / 2, b, y + h / 2, { color: CYAN }); g.fillStyle = ORANGE; g.beginPath(); g.arc(a + (b - a) * ph, y + h / 2, 3.5, 0, 7); g.fill(); }
      T(g, '右端から、露出の 1×1（RGBA32F）と、拡大して足し戻すブルームの2つに分かれる', 40, y1 + h + 64, { size: 13, c: '#c9d2dc' });
    });
    kit.draw('k7gpu', (g) => { const m = kit.gpu?.(), n = [['TAA', 'taa'], ['モーションブラー', 'mb'], ['被写界深度', 'dof'], ['ブルーム 縮小', 'down'], ['ブルーム 拡大', 'up'], ['自動露出', 'expo'], ['仕上げ', 'final']], v = m && n.map(([a, k]) => [a, m[k]]).filter((q) => q[1] != null); const L0 = at(420); panel(g, L0, TOP - 12, 420, v?.length ? v.length * 26 + 46 : 52); T(g, v?.length ? `GPU 時間（この機械・${W()}）` : 'GPU 時間：この環境では測れません', L0 + 14, TOP + 8, { size: 14, w: 700 });
      if (v?.length) { const M = Math.max(.05, ...v.map((q) => q[1])); v.forEach(([a, t], i) => { const y = TOP + 36 + i * 26; T(g, a, L0 + 14, y, { size: 13 }); g.fillStyle = ORANGE; g.fillRect(L0 + 150, y - 7, 170 * t / M, 14); T(g, t.toFixed(3) + ' ms', L0 + 328, y, { size: 13 }); }); } });

    const HAL = (i, b) => { let f = 1, r = 0, n = i; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; };
    const loupeLabels = (g, a, b) => { const S = g.h * .40, G = g.h * .012, cx = g.w * u.lp.value.w, y = g.h * (1 - .44) - S - 14; T(g, a, cx - G - S / 2, y, { al: 'center', c: '#d5d8dc', w: 700 }); T(g, b, cx + G + S / 2, y, { al: 'center', c: ORANGE, w: 700 }); };
    kit.draw('k7halton', (g) => { loupeLabels(g, '1フレーム', 'TAA の後'); const s = 170, x = L0, y = TOP + 26; panel(g, x - 12, y - 40, s + 24, s + 62); T(g, '1画素の中のサンプル位置', x, y - 22, { size: 13 }); g.strokeStyle = '#ffffff88'; g.strokeRect(x, y, s, s); const f = eng.frame % 16; for (let i = 0; i < 16; i++) { const on = i === f, a = x + HAL(i + 1, 2) * s, b = y + (1 - HAL(i + 1, 3)) * s; g.fillStyle = on ? ORANGE : 'rgba(111,211,255,.65)'; g.beginPath(); g.arc(a, b, on ? 7 : 3.5, 0, 7); g.fill(); } });
    kit.draw('k7loupeKey', (g) => loupeLabels(g, '1フレーム', 'TAA の後'));
    kit.draw('k7sharpKey', (g) => loupeLabels(g, 'シャープの前', 'シャープの後（出力）'));
    kit.draw('k7cocKey', (g) => { const D = eng.focus, A = eng.dofK, x = at(324), y = top(), w = 300, h = 120; panel(g, x, y, w + 24, h + 46); T(g, `CoC の半径（1080p 換算 px）　ピント ${D.toFixed(1)} m`, x + 12, y + 14, { size: 12 }); g.save(); g.translate(x + 12, y + 28); g.strokeStyle = '#ffffff55'; g.beginPath(); g.moveTo(0, h); g.lineTo(w, h); g.stroke(); for (let i = 0; i < w; i++) { const d = 1 * 200 ** (i / w), c = clamp((1 - D / d) * A, -1, 1) * 15.12; g.fillStyle = c < 0 ? ORANGE : CYAN; g.fillRect(i, h - Math.abs(c) / 15.12 * h, 1.4, Math.abs(c) / 15.12 * h + 1); } g.restore(); T(g, '1 m', x + 12, y + h + 38, { size: 11 }); T(g, '距離（対数）', x + w / 2, y + h + 38, { size: 11, al: 'center' }); T(g, '200 m', x + w + 12, y + h + 38, { size: 11, al: 'right' }); });
    kit.draw('k7vogel', (g, now) => { const N = Math.max(8, eng.Q.dof), R = Math.min(170, g.h * .2), x = g.w * .5 - R * 2.1, y = TOP + R + 40, n = clamp(X.vog * 1.6) * N; panel(g, x - R - 24, y - R - 46, R * 2 + 48, R * 2 + 74); T(g, `黄金角の配置　N = ${N}`, x, y - R - 26, { al: 'center', size: 14, w: 700 }); g.strokeStyle = '#ffffff55'; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); const rot = X.vog > .65 ? now * 2 : 0; let px, py;
      for (let i = 0; i < n; i++) { const r = Math.sqrt((i + .5) / N) * R, a = i * 2.399963 + rot, X1 = x + Math.cos(a) * r, Y1 = y + Math.sin(a) * r; if (i && i < 14 && X.vog < .4) { g.strokeStyle = 'rgba(111,211,255,.35)'; g.beginPath(); g.moveTo(px, py); g.lineTo(X1, Y1); g.stroke(); } px = X1; py = Y1; g.fillStyle = i + 1 > n - 1 && n < N ? ORANGE : CYAN; g.beginPath(); g.arc(X1, Y1, 4.5, 0, 7); g.fill(); } T(g, `${Math.floor(n)} 点`, x, y + R + 18, { al: 'center', size: 13 }); });
    kit.draw('k7ema', (g) => { if (X.loupeOn) loupeLabels(g, '1フレーム', 'TAA の後'); const w = 300, h = 110, a = P.alpha.get(), x = at(w + 28), y = top(); panel(g, x, y, w + 28, h + 74); T(g, `何フレーム前の画を、どれだけ使っているか（α = ${a.toFixed(3)}）`, x + 12, y + 16, { size: 12 }); for (let i = 0; i < 60; i++) { const v = a * (1 - a) ** i / Math.max(a, .085); g.fillStyle = i ? CYAN : ORANGE; g.fillRect(x + 14 + i * 5, y + 34 + h * (1 - Math.min(1, v)), 4, h * Math.min(1, v) + 1); } T(g, '今', x + 14, y + h + 46, { size: 11 }); T(g, '60フレーム前', x + w + 14, y + h + 46, { size: 11, al: 'right' }); T(g, `平均として ${((2 - a) / a).toFixed(1)} フレーム分　(2−α)/α`, x + 12, y + h + 62, { size: 13, w: 700, c: ORANGE }); });
    kit.draw('k7bloomKey', (g) => T(g, `1/2 の段 ${eng.b.ups[0].width}×${eng.b.ups[0].height}　5回の拡大で足し終えた結果`, L0, TOP, { size: 14 }));

    const expoPlot = (g, now, x, y, w, h) => { panel(g, x, y, w, h); const A = hist.filter((q) => now - q[0] < 10); T(g, '露出の倍率', x + 12, y + 16, { size: 13, w: 700 }); T(g, '目標', x + 110, y + 16, { size: 13, c: CYAN }); T(g, '使っている値', x + 160, y + 16, { size: 13, c: ORANGE }); if (A.length < 2) return; const b = [x + 48, y + 32, w - 64, h - 58], M = Math.max(.1, ...A.map((q) => Math.max(q[1], q[2]))) * 1.15; g.strokeStyle = '#ffffff44'; g.strokeRect(...b);
      for (const f of [0, .5, 1]) T(g, (M * f).toFixed(2), b[0] - 6, b[1] + b[3] * (1 - f), { size: 11, al: 'right' }); T(g, '10 秒前', b[0], b[1] + b[3] + 14, { size: 11 }); T(g, '今', b[0] + b[2], b[1] + b[3] + 14, { size: 11, al: 'right' });
      for (const [i, c] of [[2, CYAN], [1, ORANGE]]) { g.strokeStyle = c; g.lineWidth = 2.4; g.beginPath(); A.forEach((q, k) => { const X0 = b[0] + b[2] * (1 - (now - q[0]) / 10), Y0 = b[1] + b[3] * (1 - q[i] / M); k ? g.lineTo(X0, Y0) : g.moveTo(X0, Y0); }); g.stroke(); } const q = A.at(-1); T(g, q[1].toFixed(3), b[0] + b[2] + 4, b[1] + b[3] * (1 - q[1] / M) - 10, { size: 12, c: ORANGE, al: 'right' }); };
    kit.draw('k7expo', (g, now) => expoPlot(g, now, at(400), top(), 400, 190));
    kit.draw('k7meterKey', (g, now) => { const m = eng.b.mips[4]; T(g, `ブルームの 1/32 の段（${m.width}×${m.height}）を 8×8 点で読む　円の大きさ＝重み`, L0, TOP, { size: 15, w: 700 }); expoPlot(g, now, L0, TOP + 18, 340, 150); });

    kit.draw('k7step', (g) => { const s = u.step.value, n = Math.min(8, Math.floor(s + 1e-4)), f = s - n, X0 = f * 1.02 * g.w; if (f > .001 && n < 8) { g.fillStyle = ORANGE; g.fillRect(X0 - 1, 0, 2, g.h); T(g, '＋ ' + STEPS[n + 1], X0 - 12, g.h * .46, { al: 'right', size: 20, w: 700, c: ORANGE }); T(g, STEPS[n], X0 + 12, g.h * .46, { size: 15 }); } panel(g, L0 - 12, TOP - 8, 300, STEPS.length * 22 + 14); STEPS.forEach((q, i) => T(g, `${i}  ${q}`, L0, TOP + 8 + i * 22, { size: 14, w: i === n + 1 && f > .001 ? 700 : 500, c: i <= n ? '#fff' : i === n + 1 && f > .001 ? ORANGE : '#7d858f' })); });

    const AN = ['実寸の板（1画素1点の判定）', '被覆率のアルファ・TAA の前に描画', '被覆率のアルファ・TAA とピントの後に描画（本編）'];
    kit.draw('k7arrowKey', (g) => { T(g, AN[mode], L0, TOP, { size: 17, w: 700, c: mode === 2 ? ORANGE : '#fff' }); if (X.hit) T(g, `枠の中を9倍に拡大　矢まで ${X.hit.toFixed(0)} m`, g.w * .74, g.h * .14 - 14, { al: 'center', size: 14 }); });
    // 1画素の幅と矢の幅を、実際のカメラの値で比べる
    kit.draw('k7cover', (g, now) => { const x = L0, y = TOP - 8, n = 9, m = 5, s = Math.min(44, g.w / 30), pxw = (d) => d * 2 * Math.tan(camera.fov * Math.PI / 360) / eng.b.h, D = 8 * 25 ** (.5 - .5 * Math.cos(now * .6)), hw = .0042 / pxw(D); panel(g, x, y, n * s + 150, m * s + 86); T(g, `距離 ${D.toFixed(0)} m　1画素 = ${(pxw(D) * 1000).toFixed(1)} mm　矢柄 = 8.4 mm`, x + 14, y + 18, { size: 14, w: 700 });
      const X0 = x + 14, Y0 = y + 36, sl = .16, off = Math.sin(now * .9) * .5; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const cy = m / 2 + off + (i - n / 2 + .5) * sl, d = j + .5 - cy, c = clamp(Math.min(hw, d + .5) - Math.max(-hw, d - .5)); g.fillStyle = `rgba(255,157,60,${c})`; g.fillRect(X0 + i * s, Y0 + j * s, s, s); g.strokeStyle = 'rgba(255,255,255,.22)'; g.strokeRect(X0 + i * s, Y0 + j * s, s, s); if (c > .02) T(g, (c * 100).toFixed(0) + '%', X0 + (i + .5) * s, Y0 + (j + .5) * s, { size: 11, al: 'center' }); }
      g.strokeStyle = CYAN; g.lineWidth = 1.5; for (const e of [-hw, hw]) { g.beginPath(); g.moveTo(X0, Y0 + (m / 2 + off - n / 2 * sl + e) * s); g.lineTo(X0 + n * s, Y0 + (m / 2 + off + n / 2 * sl + e) * s); g.stroke(); } T(g, '水色＝矢の実寸', X0 + n * s + 12, Y0 + 14, { size: 12, c: CYAN }); T(g, '橙＝アルファ', X0 + n * s + 12, Y0 + 36, { size: 12, c: ORANGE }); T(g, '格子＝画素', X0 + n * s + 12, Y0 + 58, { size: 12 }); T(g, `矢の幅は ${(hw * 2).toFixed(2)} 画素`, X0, Y0 + m * s + 22, { size: 15, w: 700 }); });

    // 一つのビートで変えた値は、次のビートへ持ち越さない
    const TAP = { '7-1': 'k7clipA', '7-2': 'k7clipA', '7-0': 'k7expoT', '7-6': 'k7expoT' };
    for (const c of this.chapters) { kit.on('enter:' + c.id, () => { reset(); live = true; X.same(c.id === '7-8'); kit.variantOn(...(TAP[c.id] ? [TAP[c.id]] : [])); }); kit.on('leave:' + c.id, () => { live = false; reset(); X.same(false); }); c.beats.forEach((b, i) => kit.on(`leave:${c.id}:${i + 1}`, () => reset(true))); }
    kit.on('frame', () => { if (live) readExpo(kit.now()); });
  },
};
