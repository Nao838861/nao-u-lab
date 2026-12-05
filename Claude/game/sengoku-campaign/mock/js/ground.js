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
    Object.assign(shader.uniforms, { gSplat: u.splat, gWater: u.water, terrainGrain: u.grain, uDev: u.devU });
    shader.vertexShader = 'varying float terrainDepth;\nvarying vec2 vGP;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      terrainDepth = -mvPosition.z;
      vGP = position.xz + vec2(${f(o.SX / 2)}, ${f(o.SZ / 2)});`);
    shader.fragmentShader = `
      uniform sampler2D gSplat, gWater, terrainGrain;
      uniform float uDev;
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

      // ── 田畑の区画：2×2マス（80m）で筋の向きを揃え、1マスを3〜4本の短冊に割る。短冊は半分で切れることもある。
      vec2 cid = floor(g), lc = fract(g) * CELL;
      bool alongX = terrainHash(floor(g / 2.0) + .37) < .5;
      vec2 q = alongX ? lc : lc.yx;
      float nStrip = terrainHash(floor(g / 2.0) + 5.1) < .45 ? 3.0 : 4.0, sw = CELL / nStrip;
      float si = floor(q.y / sw);
      bool split = terrainHash(cid * 1.7 + si) < .45;
      float cut = CELL * (.38 + .24 * terrainHash(cid + si + 3.0));
      float side = split && q.x > cut ? 1.0 : 0.0;
      float dv = min(q.y - si * sw, (si + 1.0) * sw - q.y);
      float du = min(q.x, CELL - q.x);
      if (split) du = min(du, abs(q.x - cut));
      float ld = min(du, dv);                                 // 畦の中心線までの距離（m）
      // 畦の法面の向き（いちばん近い畦から離れる向き）
      float su = q.x < CELL * .5 ? 1.0 : -1.0;
      if (split && abs(q.x - cut) < min(q.x, CELL - q.x)) su = q.x > cut ? 1.0 : -1.0;
      float sv = (q.y - si * sw) < sw * .5 ? 1.0 : -1.0;
      vec2 lgrad = du < dv ? vec2(su, 0.0) : vec2(0.0, sv);
      if (!alongX) lgrad = lgrad.yx;
      float plotId = terrainHash(cid * 3.1 + vec2(si, side) * 7.3);

      // 開墾：順番（G）が開発度より後ろのマスは原野。境目は短冊ごとに少しずつ進む
      float wild = arable ? smoothstep(uDev - .006, uDev + .006, C.g + (plotId - .5) * .012) : 0.0;
      float field = arable ? 1.0 - wild : 0.0;

      // ── 作付け：旧暦5月。田は水を張ったばかり・若い稲・育った稲・代かき・休み田、畑は麦・刈り跡・豆菜・起こした畑
      vec3 cropC; float det, wetP;
      float cv = plotId;
      if (k == 4) {
        if (cv < .18)      { cropC = vec3(114., 128., 112.); det = .35; wetP = 1.0; }
        else if (cv < .52) { cropC = vec3(104., 130., 80.);  det = .8;  wetP = .5; }
        else if (cv < .74) { cropC = vec3(92., 124., 62.);   det = .9;  wetP = .25; }
        else if (cv < .84) { cropC = vec3(126., 118., 94.);  det = .2;  wetP = .75; }
        else               { cropC = vec3(118., 126., 76.);  det = .4;  wetP = 0.0; }
      } else {
        float c2 = fract(cv * 3.7);
        if (c2 < .36)      { cropC = vec3(180., 156., 88.);  det = .9; }
        else if (c2 < .58) { cropC = vec3(156., 134., 96.);  det = .7; }
        else if (c2 < .84) { cropC = vec3(112., 128., 70.);  det = .6; }
        else               { cropC = vec3(146., 124., 92.);  det = .3; }
        wetP = 0.0;
      }
      wetP = floor(wetP * 4.0 + .5) / 4.0;
      // 区画が画素より細かくなる遠景では、区画ごとの色を田（畑）の平均色へ寄せてちらつかせない
      float plotFade = 1.0 - smoothstep(3.0, 9.0, footprint0);
      vec3 avgC = k == 4 ? vec3(108., 126., 82.) : vec3(132., 130., 82.);   // 遠目の畑は原野と見分けられる緑寄りに
      cropC = mix(avgC, cropC, plotFade);
      det = mix(.6, det, plotFade);
      wetP *= plotFade;
      vec3 fieldC = srgb(cropC) * (.92 + .16 * mix(.5, fract(plotId * 997.0), plotFade)) * (.90 + .12 * n1 + .08 * n2);

      // ── 自然の素材：境目をうねらせた位置のマスを使う。耕地のマスは「原野（未開墾）」か、この場の素材に置き換える
      vec4 Wc = groundCell(groundWarp(gp) / CELL);
      int kw = groundKind(Wc);
      float wildTan = arable ? 1.0 : 0.0;
      int kn = kw;
      if (kw == 4 || kw == 5) {
        if (Wc.g >= uDev || arable) { kn = 6; wildTan = 1.0; } else kn = k;
      }
      if (k >= 8 || kw >= 9) kn = k;                // 村・町・城は格子どおり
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
      // 未開墾の耕地：去年の枯れ草が残る草地（黄土色）に、若草と藪の濃い斑・すすきの明るい群れ。畦も田の水面もない
      if (wildTan > 0.0 && kn == 6) {
        float g1 = terrainFbm(gp / 23.0), g2 = terrainNoise(gp / 3.5);
        vec3 wildC = mix(vec3(.25, .21, .095), vec3(.17, .17, .07), g1);
        wildC = mix(wildC, vec3(.07, .10, .04), smoothstep(.66, .78, terrainFbm(gp / 6.0 + 9.0)) * .85);
        wildC = mix(wildC, vec3(.30, .26, .13), smoothstep(.64, .8, terrainFbm(gp / 11.0 + 4.0)) * .5);
        natC = wildC * (.86 + .28 * g2);
      }
      diffuseColor.rgb = mix(natC, fieldC, field);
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
        float row = cos(bed.y * 10.47) * (1.0 - smoothstep(.10, .34, footprint));
        surface += row * (.045 + .13 * broad.r) * fld;
        vec2 cl = floor(bed / vec2(.37,.48));
        vec2 stalk = fract(bed / vec2(.37,.48)) - .5;
        stalk -= (vec2(terrainHash(cl),terrainHash(cl + 67.0)) - .5) * .65;
        float stub = (1.0 - smoothstep(.035,.19,length(stalk))) * smoothstep(.18,.62,terrainHash(cl + 23.0));
        stub *= 1.0 - smoothstep(.04,.18,footprint);
        vec3 ground = diffuseColor.rgb * max(.25, 1.0 + surface);
        // 田植え後の田：株の間に水面、株は若い緑。乾いた畑は麦の刈株のまま。
        float paddyWet = wetP * fld;
        ground += vec3(.112,.066,.018) * stub * fld * (1.0 - paddyWet);
        vec3 pondC = diffuseColor.rgb * vec3(.74,.84,.88) + vec3(.035,.045,.05);
        ground = mix(ground, pondC, paddyWet * (1.0 - stub) * .6 * (1.0 - smoothstep(.1,.5,footprint)));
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
        vec3 leveeGrass = vec3(.098, .128, .046) * (1.0 + (tuft.r - .5) * .9 * sharp);
        vec3 leveeSide = leveeGrass * (1.0 - facing * .42 * sharp);
        vec3 levee = mix(leveeSide, leveeGrass * 1.06, crest / max(body, 1e-3));
        diffuseColor.rgb = mix(diffuseColor.rgb, levee, body * mix(.35, .92, sharp) * field);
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
        float facingCam = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0);
        float fres = .02 + .16 * pow(1.0 - facingCam, 5.0);
        totalEmissiveRadiance += wet * fres * vec3(.20, .25, .29) * (.7 + .6 * ripple.g);
        // 水を張った田は浅い角度で空を映す（苗の間の水面）
        float fresP = .02 + .16 * pow(1.0 - facingCam, 4.0);
        totalEmissiveRadiance += wetP * field * (1.0 - wet) * fresP * vec3(.30, .34, .37) * (.85 + .3 * ripple.g);
      }
    `);
  };
}
