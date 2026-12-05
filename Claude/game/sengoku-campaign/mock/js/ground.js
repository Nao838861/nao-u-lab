// 地表の描き方（Cities: Skylines 2 などと同じ作り）：一枚絵の地表画像は持たず、
//   ・40m の土地利用格子を「素材の塗り分け表」として 1 マス 1 画素で読み、
//   ・マスごとの素材（田・畑・原野・森・葦原・干潟・村・町…）を、地面に固定した繰り返し素材と式で描く。
//   ・岸の位置だけは 6m の水の距離場で細かく出す。道は地形に沿わせた帯（world.js）。
// 田畑の区画（畦）はマスの中を条里のように割って作るので、畦はいつも格子の線に乗る。
// 格子を書き換えれば（開墾・築城・町割り）地表もその場で変わる。
//
// 森・原・葦原は、境目を数十mうねらせた位置の素材を使い、格子の四角を見せない（樹木の配置も同じうねりを使う）。
export const WARP_GLSL = `
vec2 groundWarp(vec2 p) {
  return p + 13.0 * vec2(sin(p.y * .031 + 2.0 * sin(p.x * .017)), sin(p.x * .029 + 2.0 * sin(p.y * .021)))
           + 5.0 * vec2(sin(p.y * .11 + p.x * .05), sin(p.x * .13 - p.y * .07));
}`;
export function groundWarp(px, pz) {
  return [px + 13 * Math.sin(pz * .031 + 2 * Math.sin(px * .017)) + 5 * Math.sin(pz * .11 + px * .05),
          pz + 13 * Math.sin(px * .029 + 2 * Math.sin(pz * .021)) + 5 * Math.sin(px * .13 - pz * .07)];
}

// u: { splat, water, grain, devU }（three の uniform 形式）、o: { SX, SZ, cell, gw, gh }
export function applyGround(material, u, o) {
  const f = (v) => v.toFixed(2);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { gSplat: u.splat, gWater: u.water, terrainGrain: u.grain, uDev: u.devU, uFlood: u.flood });
    shader.vertexShader = 'varying float terrainDepth;\nvarying vec2 vGP;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      terrainDepth = -mvPosition.z;
      vGP = position.xz + vec2(${f(o.SX / 2)}, ${f(o.SZ / 2)});`);
    shader.fragmentShader = `
      uniform sampler2D gSplat, gWater, terrainGrain;
      uniform float uDev, uFlood;
      varying float terrainDepth;
      varying vec2 vGP;
      const float CELL = ${f(o.cell)};
      const vec2 GSIZE = vec2(${f(o.gw)}, ${f(o.gh)});
      const vec2 MAPSIZE = vec2(${f(o.SX)}, ${f(o.SZ)});
      ${WARP_GLSL}
      float terrainHash(vec2 p) {
        vec3 h = fract(vec3(p.xyx) * 0.1031);
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }
      // 数m以上の模様は値ノイズで作る（写真素材を引き伸ばすとミップで濃淡が平らになるため）
      float terrainNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(terrainHash(i), terrainHash(i + vec2(1.0, 0.0)), u.x),
                   mix(terrainHash(i + vec2(0.0, 1.0)), terrainHash(i + 1.0), u.x), u.y);
      }
      float terrainFbm(vec2 p) {
        return terrainNoise(p) * .5 + terrainNoise(p * 2.03 + 17.0) * .3 + terrainNoise(p * 4.01 + 31.0) * .2;
      }
      vec4 groundCell(vec2 g) { return texture2D(gSplat, (floor(g) + .5) / GSIZE); }
      int groundKind(vec4 c) { return int(c.r * 255.0 + .5); }
      vec3 srgb(vec3 c) { return pow(c / 255.0, vec3(2.2)); }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 gp = vGP;
      float footprint0 = max(fwidth(gp.x), fwidth(gp.y));   // 1画素あたりのm
      vec2 g = gp / CELL;
      vec4 C = groundCell(g);
      int k = groundKind(C);
      bool arable = k == 4 || k == 5;
      float n1 = terrainNoise(gp / 180.0), n2 = terrainNoise(gp / 40.0), n3 = terrainNoise(gp / 13.5);

      // ── 田畑の区画（条里の長地型に倣う）：数百m単位の地域で筋の向きが揃い、1マスを幅約10mの細長い短冊に割る。
      // 短冊の端は格子の線で切れる（畦がいつも格子に乗る）。隣とつながった広い田、途中で切れた田がときどき混じる。
      // 条里でない地域（jori≈0）は短冊の幅が不揃いで、畦が少しうねる。
      vec2 cid = floor(g), lc = fract(g) * CELL;
      bool alongX = terrainNoise(gp / 1400.0 + 2.0) > .72;   // 多くは南北の筋、ところどころ東西
      vec2 q = alongX ? lc : lc.yx;                            // q.x 短冊の長さ方向、q.y 幅方向
      float jori = smoothstep(.35, .55, terrainNoise(gp / 900.0 + 8.0));
      float cs = terrainHash(cid + 1.3);
      vec3 bnd = vec3(.25, .5, .75) + (vec3(terrainHash(cid + 2.1), terrainHash(cid + 3.7), terrainHash(cid + 5.3)) - .5) * .13 * (1.0 - jori);
      vec3 has = step(vec3(.16), vec3(terrainHash(cid * 1.9 + .1), terrainHash(cid * 1.9 + 1.1), terrainHash(cid * 1.9 + 2.1)));
      float s0 = (q.y + (1.0 - jori) * .7 * sin(q.x * .16 + cs * 6.283)) / CELL;
      vec3 db = mix(vec3(9.0), abs(s0 - bnd) * CELL, has);
      float edgeV = min(q.y, CELL - q.y);
      float dv = min(edgeV, min(db.x, min(db.y, db.z)));
      float lowB = max(max(has.x * step(bnd.x, s0) * bnd.x, has.y * step(bnd.y, s0) * bnd.y), has.z * step(bnd.z, s0) * bnd.z);
      float nb = dv == edgeV ? (q.y < CELL * .5 ? 0.0 : 1.0) : dv == db.x ? bnd.x : dv == db.y ? bnd.y : bnd.z;
      bool split = terrainHash(cid * 1.7 + lowB * 11.0) < mix(.4, .12, jori);
      float cut = CELL * (.35 + .3 * terrainHash(cid + lowB * 7.0 + 3.0));
      float side = split && q.x > cut ? 1.0 : 0.0;
      float du = min(q.x, CELL - q.x);
      if (split) du = min(du, abs(q.x - cut));
      float ld = min(du, dv);                                 // 畦の中心線までの距離（m）
      // 畦の法面の向き（いちばん近い畦から離れる向き）
      float su = q.x < CELL * .5 ? 1.0 : -1.0;
      if (split && abs(q.x - cut) < min(q.x, CELL - q.x)) su = q.x > cut ? 1.0 : -1.0;
      float sv = s0 > nb ? 1.0 : -1.0;
      vec2 lgrad = du < dv ? vec2(su, 0.0) : vec2(0.0, sv);
      if (!alongX) lgrad = lgrad.yx;
      float plotId = terrainHash(cid * 3.1 + vec2(lowB * 13.0, side * 7.3));

      // 開墾：順番（G）が開発度より後ろのマスは原野。境目は短冊ごとに少しずつ進む
      float wild = arable ? smoothstep(uDev - .006, uDev + .006, C.g + (plotId - .5) * .012) : 0.0;
      float field = arable ? 1.0 - wild : 0.0;
      // 開墾の最前線：すぐ先の区画は掘り返した土と盛りかけの畦、その先は村人が草を刈った原。荒野との境をなだらかにする
      float dvO = C.g - uDev;
      float clearing = arable ? (1.0 - smoothstep(.006, .014, dvO)) * wild : 0.0;
      float mown = arable ? (1.0 - smoothstep(.018, .07, dvO)) * wild : 0.0;

      // ── 作付け：旧暦5月。田は水を張ったばかり・若い稲・育った稲・代かき・休み田、畑は麦・刈り跡・豆菜・起こした畑
      vec3 cropC; float det, wetP;
      // 作付けの段階は水系・村ごとの数百mの塊で揃う（田植えは村単位でほぼ一斉）。短冊ごとの差は小さな揺らぎだけ
      float zone = terrainNoise(gp / 430.0 + 11.0) * .65 + terrainNoise(gp / 160.0 + 5.0) * .35;
      float st = clamp((zone - .5) * 1.5 + .5 + (plotId - .5) * .1, 0.0, 1.0);
      if (k == 4) {
        // 0 代かき → .35 植えたて（水面に細い苗） → .7 若い稲 → 1 根付いた稲
        vec3 c0 = vec3(116., 118., 96.), c1 = vec3(100., 126., 90.), c2 = vec3(90., 128., 70.), c3 = vec3(82., 124., 56.);
        cropC = st < .35 ? mix(c0, c1, st / .35) : st < .7 ? mix(c1, c2, (st - .35) / .35) : mix(c2, c3, (st - .7) / .3);
        det = mix(.25, .9, smoothstep(.2, .9, st));
        wetP = 1.0 - smoothstep(.25, .75, st);
      } else {
        // 畑：刈り入れ前の麦 → 刈り跡 → 豆・菜を蒔いた畑。こちらも村ごとに揃う
        vec3 d0 = vec3(168., 148., 90.), d1 = vec3(150., 132., 96.), d2 = vec3(116., 126., 74.);
        cropC = st < .5 ? mix(d0, d1, st / .5) : mix(d1, d2, (st - .5) / .5);
        det = mix(.9, .6, st);
        wetP = 0.0;
      }
      // 区画が画素より細かくなる遠景では、区画ごとの色を田（畑）の平均色へ寄せてちらつかせない
      float plotFade = 1.0 - smoothstep(3.0, 9.0, footprint0);
      vec3 avgC = k == 4 ? vec3(96., 126., 76.) : vec3(126., 130., 78.);   // 遠目の畑は原野と見分けられる緑寄りに
      cropC = mix(avgC, cropC, plotFade);
      det = mix(.6, det, plotFade);
      wetP *= plotFade;
      vec3 fieldC = srgb(cropC) * (.96 + .08 * mix(.5, fract(plotId * 997.0), plotFade)) * (.90 + .12 * n1 + .08 * n2);

      // ── 自然の素材：境目をうねらせた位置のマスを使う。耕地のマスは「原野（未開墾）」か、この場の素材に置き換える
      vec4 Wc = groundCell(groundWarp(gp) / CELL);
      int kw = groundKind(Wc);
      float wildTan = arable ? 1.0 : 0.0;
      int kn = kw;
      if (kw == 4 || kw == 5) {
        if (Wc.g >= uDev || arable) { kn = 6; wildTan = 1.0; } else kn = k;
      }
      if (k >= 10 || kw >= 10) kn = k;              // 武家地・寺社・城は格子どおり。村・町の地面は境目をうねらせる
      if (kw == 9 && k < 8) kn = 9;
      if (kn == 4 || kn == 5) kn = 6;
      vec3 natC; float woods = 0.0, meadow = 0.0;
      if (kn == 7) {
        natC = mix(srgb(vec3(36., 56., 34.)), srgb(vec3(68., 96., 44.)), clamp((n2 - .35) * 3.0, 0.0, 1.0)) * (.72 + .5 * n3);
        woods = 1.0;
      } else if (kn == 3) {                          // 葦原：ところどころ水たまり
        natC = srgb(vec3(100., 122., 70.)) * (.85 + .25 * n3);
        float pool = smoothstep(.74, .77, terrainNoise(gp / 9.0 + 3.0) * .7 + terrainNoise(gp / 2.6) * .3);
        natC = mix(natC, srgb(vec3(74., 96., 92.)), pool);
        meadow = 1.0 - pool;
      } else if (kn == 1) {                          // 干潟：泥と澪筋
        natC = srgb(vec3(118., 112., 94.)) * (.86 + .2 * n2);
        natC = mix(natC, srgb(vec3(86., 98., 96.)), smoothstep(.76, .8, terrainNoise(gp / 27.0 + 9.0)));
      } else if (kn == 0) {
        natC = srgb(vec3(52., 78., 86.));
      } else if (kn == 8) {                          // 村：屋敷地の土と庭の草
        natC = mix(srgb(vec3(124., 134., 74.)) * (.88 + .15 * n2), srgb(vec3(126., 122., 88.)), smoothstep(.4, .6, terrainNoise(gp / 9.0)) * .8);
        meadow = .5;
      } else if (kn == 9 || kn == 10 || kn == 11) {  // 町・武家地・寺社：踏み固めた土
        natC = srgb(vec3(140., 126., 96.)) * (.9 + .15 * n2);
      } else {                                       // 原・川べり・城の周り
        natC = mix(srgb(vec3(124., 134., 74.)), srgb(vec3(104., 118., 60.)), n1) * (.88 + .15 * n2 + .08 * n3);
        meadow = 1.0;
      }
      // 未開墾の耕地：場所ごとの姿（焼くときに決めた種類）。どれも畦も田の水面もない
      //   0 村の間の草地（若草と去年の枯れ草、すすき、藪） 1 川べり・海辺の低地の葦原と湿地
      //   2 台地の草山（刈り込まれた草と裸地、松の疎林） 3 河原の草と砂礫
      if (wildTan > 0.0 && kn == 6) {
        int wt = int((arable ? C.b : Wc.b) * 255.0 + .5);
        float g1 = terrainFbm(gp / 23.0), g2 = terrainNoise(gp / 3.5);
        if (wt == 1) {
          natC = mix(srgb(vec3(132., 124., 82.)), srgb(vec3(150., 132., 88.)), g1) * (.86 + .22 * g2);   // 去年の枯れ葦
          float pool = smoothstep(.74, .77, terrainNoise(gp / 9.0 + 3.0) * .7 + terrainNoise(gp / 2.6) * .3);
          natC = mix(natC, srgb(vec3(74., 96., 92.)), pool);
          meadow = 1.0 - pool;
        } else if (wt == 2) {
          natC = mix(srgb(vec3(160., 140., 94.)), srgb(vec3(138., 128., 82.)), g1) * (.88 + .2 * g2);
          natC = mix(natC, srgb(vec3(158., 136., 100.)), smoothstep(.68, .76, terrainFbm(gp / 8.0 + 2.0)) * .7);   // 裸地
          vec2 pc = gp / 7.0, pi = floor(pc);
          vec2 pf = fract(pc) - .5 - (vec2(terrainHash(pi + 1.7), terrainHash(pi + 8.3)) - .5) * .5;
          float tree = step(terrainHash(pi + 4.4), .03 + .14 * smoothstep(.35, .7, terrainFbm(gp / 60.0)));
          float crown = tree * (1.0 - smoothstep(.2, .32, length(pf)));
          crown = mix(crown, tree * .3, smoothstep(.1, .4, fwidth(pc.x)));
          natC = mix(natC, srgb(vec3(86., 100., 56.)), crown * .8);   // 低い柴・灌木
          meadow = 1.0;
        } else if (wt == 3) {
          natC = mix(srgb(vec3(146., 136., 92.)), srgb(vec3(164., 156., 132.)), smoothstep(.45, .6, terrainFbm(gp / 14.0 + 6.0))) * (.88 + .2 * g2);
          meadow = .6;
        } else {
          vec3 wildC = mix(srgb(vec3(158., 140., 90.)), srgb(vec3(136., 128., 80.)), g1);   // 枯れ草色の原。若草は斑に
          wildC = mix(wildC, srgb(vec3(104., 110., 62.)), smoothstep(.66, .78, terrainFbm(gp / 6.0 + 9.0)) * .55);   // 藪
          wildC = mix(wildC, srgb(vec3(176., 160., 112.)), smoothstep(.64, .8, terrainFbm(gp / 11.0 + 4.0)) * .5); // すすき
          natC = wildC * (.88 + .22 * g2);
          meadow = 1.0;
        }
      }
      if (mown > 0.0 && kn == 6) {
        float cutP = smoothstep(.3, .55, terrainNoise(gp / 16.0 + 2.0) + mown * .35);
        natC = mix(natC, srgb(vec3(138., 140., 90.)) * (.9 + .2 * terrainNoise(gp / 3.0)), cutP * mown * .75);
      }
      diffuseColor.rgb = mix(natC, fieldC, field);
      {
        float furrow = .5 + .5 * cos(q.y * 2.6);
        vec3 soilC = srgb(vec3(128., 104., 76.)) * (.82 + .25 * terrainNoise(gp / 2.2)) * (.9 + .16 * furrow);
        diffuseColor.rgb = mix(diffuseColor.rgb, soilC, clearing * .92);
      }
      // 台風の出水：川べり・海辺の低い耕地（種類1）が泥水をかぶる。まだらに広がる
      bool lowW = (kw == 4 || kw == 5) && int(Wc.b * 255.0 + .5) == 1;   // 境目をうねらせて四角を見せない
      float floodA = lowW ? smoothstep(.0, .18, uFlood * .85 - terrainFbm(gp / 45.0 + 3.0) * .75) : 0.0;
      woods *= 1.0 - field;
      meadow *= 1.0 - field;

      if (terrainDepth < 650.0) {
        // 近景：地面に固定した写真素材の藁・土・落葉と、刈株・苗の列
        vec2 p = gp;
        float a = alongX ? 0.0 : 1.5708;
        vec2 plot = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
        vec2 bend = vec2(sin(p.y * .19 + sin(p.x * .09)), cos(p.x * .23 + p.y * .07));
        vec3 broad = texture2D(terrainGrain, mat2(.8,.6,-.6,.8) * p / 17.0).rgb;
        vec3 fine = texture2D(terrainGrain, (p + bend * .23) / 2.1).rgb;
        vec3 relief = (fine - .50) * 1.46 + (broad - .50) * .78;
        float fld = field * smoothstep(.0, .5, det + (fine.g - .5) * .18);
        float surface = mix(mix(relief.g, relief.b, .35), relief.b, woods);
        surface = mix(surface, relief.r, fld);
        vec2 bed = plot + bend * .11 + (broad.rg - .5) * .22;
        float footprint = max(fwidth(bed.x), fwidth(bed.y));
        float row = cos(bed.y * 10.47) * (1.0 - smoothstep(.06, .2, footprint));
        surface += row * (.045 + .13 * broad.r) * fld;
        vec2 cl = floor(bed / vec2(.37,.48));
        vec2 stalk = fract(bed / vec2(.37,.48)) - .5;
        stalk -= (vec2(terrainHash(cl),terrainHash(cl + 67.0)) - .5) * .65;
        float stub = (1.0 - smoothstep(.035,.19,length(stalk))) * smoothstep(.18,.62,terrainHash(cl + 23.0));
        stub *= 1.0 - smoothstep(.03,.09,footprint);
        vec3 ground = diffuseColor.rgb * max(.25, 1.0 + surface);
        // 田植え後の田：株の間に水面、株は若い緑。乾いた畑は麦の刈株のまま。
        float paddyWet = wetP * fld;
        ground += vec3(.112,.066,.018) * stub * fld * (1.0 - paddyWet);
        vec3 pondC = diffuseColor.rgb * vec3(.74,.84,.88) + vec3(.035,.045,.05);
        ground = mix(ground, pondC, paddyWet * .45 * (1.0 - smoothstep(.1,.5,footprint)));
        ground = mix(ground, vec3(.20,.29,.10) * (.8 + .4 * broad.g), stub * paddyWet * .85);
        ground *= 1.0 + (broad.b - .50) * vec3(.28,.08,-.16) * (1.0 - woods);
        ground += meadow * (fine.r - .5) * vec3(.036,.030,.008);
        float nearWeight = 1.0 - smoothstep(240.0,650.0,terrainDepth);
        diffuseColor.rgb = mix(diffuseColor.rgb, ground, nearWeight);
      }
      {
        // 山の森と原：木冠・草むら・低木の模様を重ねる。画素が模様より粗くなる距離では平均の明るさへ溶かす。
        float m1 = terrainFbm(gp / 70.0);
        float m2 = terrainNoise(gp / 260.0 + 7.0);
        vec3 natural = diffuseColor.rgb * (1.0 + (m1 - .5) * .34 + (m2 - .5) * .30);
        vec2 cp = gp / 4.2, ci = floor(cp), cf = fract(cp);
        float dmin = 9.0; vec2 cidT = ci, crel = vec2(0.0);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 gg = vec2(float(i), float(j));
          vec2 r = gg + vec2(terrainHash(ci + gg), terrainHash(ci + gg + 19.1)) * .8 + .1 - cf;
          float d = dot(r, r);
          if (d < dmin) { dmin = d; cidT = ci + gg; crel = r; }
        }
        float crownR = .52 + .26 * terrainHash(cidT + 7.3);
        float cd = sqrt(dmin) / crownR;
        float inCrown = 1.0 - smoothstep(.78, 1.02, cd);
        float lit = dot(-crel / crownR, normalize(vec2(.92, .40)));
        float kindT = terrainHash(cidT + 3.7);
        vec3 tint = kindT < .58 ? vec3(.80, .90, .80) : kindT < .88 ? vec3(1.16, 1.12, .82)
                  : kindT < .95 ? vec3(1.95, 1.05, .45) : vec3(2.1, .78, .42);
        vec3 crown = tint * mix(.42, 1.0 + .38 * lit * cd, inCrown) * (.9 + .2 * terrainHash(cidT + 11.0));
        float cfw = fwidth(cp.x) + fwidth(cp.y);
        crown = mix(crown, vec3(.86, .9, .82), smoothstep(.25, .75, cfw));
        crown = mix(vec3(.9), crown, .35 + .65 * smoothstep(.012, .05, cfw));
        float grove = terrainFbm(gp / 19.0 + 3.0);
        vec3 groveC = mix(vec3(.66, .74, .66), vec3(1.22, 1.16, .95), smoothstep(.3, .7, grove));
        natural = mix(natural, natural * crown * groveC, woods);
        vec3 tus = texture2D(terrainGrain, gp / 1.6).rgb;
        float gfw = fwidth(gp.x) + fwidth(gp.y);
        float sfade = 1.0 - smoothstep(1.5, 5.0, gfw), gfade = 1.0 - smoothstep(.5, 1.8, gfw);
        float susuki = smoothstep(.56, .66, terrainFbm(gp / 11.0 + 5.0) + (m1 - .5) * .3);
        susuki = mix(.18, susuki, sfade);
        float bush = smoothstep(.70, .80, terrainFbm(gp / 3.2 + 11.0));
        bush = mix(.06, bush, gfade);
        float patchy = mix(.5, terrainNoise(gp / 5.0 + 23.0), 1.0 - smoothstep(.8, 2.6, gfw));
        vec3 meadowC = natural * (1.0 + (tus.r - .5) * .7 * (1.0 - smoothstep(.15, .6, gfw)) + (patchy - .5) * .18);
        meadowC = mix(meadowC, natural * vec3(1.25, 1.2, 1.02) * (.9 + .25 * tus.g), susuki * .3);
        meadowC = mix(meadowC, natural * vec3(.62, .70, .52), bush * .5);
        natural = mix(natural, meadowC, meadow);
        diffuseColor.rgb = mix(diffuseColor.rgb, natural, 1.0 - field);
      }
      {
        // 畦：天端の草（半幅0.45m）と法面（半幅1.0m）。画素が畦より粗い距離では幅を広げて淡くし、色の総量を保つ。
        float fw = max(fwidth(ld), 1e-3);
        const float topW = .45, bodyW = 1.0;
        float wB = max(bodyW, fw), wT = max(topW, fw);
        float body = (1.0 - smoothstep(wB - fw * .5, wB + fw * .5, ld)) * (bodyW / wB);
        float crest = (1.0 - smoothstep(wT - fw * .5, wT + fw * .5, ld)) * (topW / wT);
        float facing = dot(lgrad, normalize(vec2(.92, .40)));
        float sharp = 1.0 - smoothstep(.25, .9, fw);
        vec3 tuft = texture2D(terrainGrain, gp / 1.3).rgb;
        vec3 leveeGrass = vec3(.13, .16, .065) * (1.0 + (tuft.r - .5) * .9 * sharp);
        vec3 leveeSide = leveeGrass * (1.0 - facing * .42 * sharp);
        vec3 levee = mix(leveeSide, leveeGrass * 1.06, crest / max(body, 1e-3));
        diffuseColor.rgb = mix(diffuseColor.rgb, levee, body * mix(.22, .85, sharp) * (field + clearing * .65));
        float foot = (smoothstep(bodyW - .05, bodyW + .1, ld) - smoothstep(bodyW + .25, bodyW + .7, ld)) * sharp;
        diffuseColor.rgb *= 1.0 - .22 * foot * field;
      }
      {
        // 川と海：岸までの符号付き距離(水中が負)から、水面・砂利の岸・湿った草を鋭く描く。
        float ws = texture2D(gWater, gp / MAPSIZE).r * 32.0 - 16.0;
        float wfw = max(fwidth(ws), 1e-3);
        float wet = 1.0 - smoothstep(-wfw * .5, wfw * .5, ws);
        // 川のマスでは岸に砂礫の河原を広めに残す
        float barW = (k == 2 || kw == 2) ? 1.1 + 7.0 * n1 : 1.1;
        float gw = max(barW, wfw);
        float gravel = (1.0 - smoothstep(gw - wfw * .5, gw + wfw * .5, ws)) * min(1.0, barW / gw);
        float damp = 1.0 - smoothstep(1.0, 3.4, ws - barW + 1.1);
        vec3 pebble = texture2D(terrainGrain, gp / 1.1).rgb;
        diffuseColor.rgb *= 1.0 - .28 * damp;
        diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(132., 124., 102.)) * (.75 + .5 * pebble.g), gravel * .9);
        float depth = clamp(-ws / 2.6, 0.0, 1.0);
        vec3 ripple = texture2D(terrainGrain, mat2(.9, .43, -.43, .9) * gp * vec2(.45, 1.4)).rgb;
        vec3 waterC = mix(vec3(.085, .085, .06), vec3(.018, .036, .042), depth) * (.85 + .3 * ripple.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, waterC, wet);
        diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(122., 112., 86.)) * (.9 + .2 * ripple.b), floodA * .85 * (1.0 - wet));
        wet = max(wet, floodA * .8);
        float facingCam = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0);
        float fres = .02 + .16 * pow(1.0 - facingCam, 5.0);
        totalEmissiveRadiance += wet * fres * vec3(.20, .25, .29) * (.7 + .6 * ripple.g);
        // 水を張った田は浅い角度で空を映す（苗の間の水面）
        float fresP = .02 + .16 * pow(1.0 - facingCam, 4.0);
        totalEmissiveRadiance += wetP * field * (1.0 - wet) * fresP * vec3(.18, .21, .23) * (.85 + .3 * ripple.g);
      }
    `);
  };
}
