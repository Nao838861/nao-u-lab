// 関ヶ原の地表シェーダ（../../../sekigahara/js/terrain.js）の複製。旧暦5月の尾張向けに、水を張った田の水面と苗の株を足した。
// 地表画像は数kmの色と区画を、写真素材は手の届く距離の藁・土・落葉を受け持つ。
// 畦は地表画像に焼かず、畦の中心線までの距離場(levee)から描く。寄っても線が細く鋭く、遠くでは同じ量の色に溶ける。
export function applyGroundDetail(material, coverage, grain, sizeX, sizeZ, levee, water, leveeW, leveeH, devU) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.terrainCover = { value: coverage };
    shader.uniforms.terrainGrain = { value: grain };
    shader.uniforms.terrainLevee = { value: levee };
    shader.uniforms.terrainWater = { value: water };
    shader.uniforms.uDev = devU || { value: 1 };
    shader.vertexShader = 'varying float terrainDepth;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nterrainDepth = -mvPosition.z;');
    shader.fragmentShader = `
      uniform sampler2D terrainCover;
      uniform sampler2D terrainGrain;
      uniform sampler2D terrainLevee;
      uniform sampler2D terrainWater;
      uniform float uDev;
      varying float terrainDepth;
      // 帯の境・区画の境・耕地区の境の符号付き距離(±8m)。畦までの距離はその絶対値の最小。
      float terrainLeveeDist(vec2 uv) {
        vec3 f = abs(texture2D(terrainLevee, uv).rgb * 16.0 - 8.0);
        return min(min(f.r, f.g), f.b);
      }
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
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      // 未開墾：開墾の順番（水の画像の B）が開発度 uDev より後ろの耕地は、草と藪の原野として描く。畦も田の水面もない
      float devOrder = texture2D(terrainWater, vMapUv).b;
      vec2 wp0 = vec2(vMapUv.x * ${sizeX.toFixed(2)}, (1.0 - vMapUv.y) * ${sizeZ.toFixed(2)});
      float wild = devOrder < .99 ? smoothstep(uDev - .008, uDev + .008, devOrder + (terrainNoise(wp0 / 7.0) - .5) * .018) : 0.0;
      {
        float g1 = terrainFbm(wp0 / 23.0), g2 = terrainNoise(wp0 / 3.5);
        // 原野：去年の枯れ草が残る草地（黄土色）に、若草と藪の濃い斑
        vec3 wildC = mix(vec3(.25, .21, .095), vec3(.17, .17, .07), g1);
        wildC = mix(wildC, vec3(.07, .10, .04), smoothstep(.66, .78, terrainFbm(wp0 / 6.0 + 9.0)) * .85); // 藪
        wildC = mix(wildC, vec3(.30, .26, .13), smoothstep(.64, .8, terrainFbm(wp0 / 11.0 + 4.0)) * .5);  // すすき
        wildC *= .86 + .28 * g2;
        diffuseColor.rgb = mix(diffuseColor.rgb, wildC, wild);
      }
      if (terrainDepth < 650.0) {
        vec3 cover = texture2D(terrainCover, vMapUv).rgb;
        vec2 p = vec2(vMapUv.x * ${sizeX.toFixed(2)}, (1.0 - vMapUv.y) * ${sizeZ.toFixed(2)});
        float a = cover.g * 2.2 - 1.0;
        vec2 plot = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
        // 写真の座標は地面に固定する。畦をまたいで区画の向きが変わってもミップがぼけない。
        vec2 bend = vec2(sin(p.y * .19 + sin(p.x * .09)), cos(p.x * .23 + p.y * .07));
        vec3 broad = texture2D(terrainGrain, mat2(.8,.6,-.6,.8) * p / 17.0).rgb;
        vec3 fine = texture2D(terrainGrain, (p + bend * .23) / 2.1).rgb;
        vec3 relief = (fine - .50) * 1.46 + (broad - .50) * .78;
        float field = smoothstep(.30, .79, cover.r + (fine.g - .5) * .18) * (1.0 - wild);
        float water = 1.0 - smoothstep(.04,.14,cover.r);
        float dirt = 1.0 - smoothstep(-.65,.65,cover.b * 14.0 - 4.0 + (fine.g - .5) * .95);
        float forest = cover.g * (1.0 - smoothstep(.17, .24, cover.r));
        float surface = mix(mix(relief.g, relief.b, .35), relief.b, forest);
        surface = mix(surface, relief.r, field);
        // 不揃いな刈株を近景でのみ見せる。遠くの画素に細い茎を残さない。
        vec2 bed = plot + bend * .11 + (broad.rg - .5) * .22;
        // 刈り跡は列の途切れと土の筋を残し、画素より細くなった列は遠景へ溶かす。
        float footprint = max(fwidth(bed.x), fwidth(bed.y));
        float row = cos(bed.y * 10.47) * (1.0 - smoothstep(.10, .34, footprint));
        surface += row * (.045 + .13 * broad.r) * field;
        vec2 cell = floor(bed / vec2(.37,.48));
        vec2 stalk = fract(bed / vec2(.37,.48)) - .5;
        stalk -= (vec2(terrainHash(cell),terrainHash(cell + 67.0)) - .5) * .65;
        float stub = (1.0 - smoothstep(.035,.19,length(stalk))) * smoothstep(.18,.62,terrainHash(cell + 23.0));
        stub *= 1.0 - smoothstep(.04,.18,footprint);
        vec3 ground = diffuseColor.rgb * max(.25, 1.0 + surface);
        // 田植え後の田：株の間に水面、株は若い緑。乾いた畑は麦の刈株のまま。
        float paddyWet = texture2D(terrainWater, vMapUv).g * field;
        ground += vec3(.112,.066,.018) * stub * field * (1.0 - paddyWet);
        vec3 pondC = diffuseColor.rgb * vec3(.74,.84,.88) + vec3(.035,.045,.05);
        ground = mix(ground, pondC, paddyWet * (1.0 - stub) * .6 * (1.0 - smoothstep(.1,.5,footprint)));
        ground = mix(ground, vec3(.20,.29,.10) * (.8 + .4 * broad.g), stub * paddyWet * .85);
        ground *= 1.0 + (broad.b - .50) * vec3(.28,.08,-.16) * (1.0 - forest);
        // 草の縁と湿った表土にも色幅を持たせる。
        float grass = (1.0 - forest) * (1.0 - field);
        ground += grass * (fine.r - .5) * vec3(.036,.030,.008);
        vec3 track = vec3(.27,.185,.108) * max(.32, 1.0 + relief.g * .93);
        ground = mix(ground, track, dirt);
        ground = mix(ground, diffuseColor.rgb * (1.0 + (broad.g - .5) * .18), water);
        float nearWeight = 1.0 - smoothstep(240.0,650.0,terrainDepth);
        diffuseColor.rgb = mix(diffuseColor.rgb, ground, nearWeight);
      }
      {
        // 山の森と原：地表画像(2.6m/画素)のなめらかな色に、木冠・草むら・低木の模様を重ねる。
        // 模様は地面に固定し、画素が模様より粗くなる距離では平均の明るさへ溶かす。
        vec3 cov = texture2D(terrainCover, vMapUv).rgb;
        float fieldish = smoothstep(.17, .24, cov.r) * (1.0 - wild);
        float land = smoothstep(.03, .12, cov.r);
        float woods = cov.g * (1.0 - fieldish) * land * (1.0 - wild);
        float meadow = (1.0 - cov.g) * (1.0 - fieldish) * land * (1.0 - wild) + wild;
        vec2 gp = vec2(vMapUv.x * ${sizeX.toFixed(2)}, (1.0 - vMapUv.y) * ${sizeZ.toFixed(2)});
        // 数十〜数百mのむら（日当たり・植生の違い）は遠景でも残す
        float m1 = terrainFbm(gp / 70.0);
        float m2 = terrainNoise(gp / 260.0 + 7.0);
        vec3 natural = diffuseColor.rgb * (1.0 + (m1 - .5) * .34 + (m2 - .5) * .30);
        // 木冠：約4.2m間隔。セルごとに位置・大きさ・樹種（杉檜／広葉樹／紅葉）を決める
        vec2 cp = gp / 4.2, ci = floor(cp), cf = fract(cp);
        float dmin = 9.0; vec2 cid = ci, crel = vec2(0.0);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 r = g + vec2(terrainHash(ci + g), terrainHash(ci + g + 19.1)) * .8 + .1 - cf;
          float d = dot(r, r);
          if (d < dmin) { dmin = d; cid = ci + g; crel = r; }
        }
        float crownR = .52 + .26 * terrainHash(cid + 7.3);
        float cd = sqrt(dmin) / crownR;
        float inCrown = 1.0 - smoothstep(.78, 1.02, cd);
        float lit = dot(-crel / crownR, normalize(vec2(.92, .40)));
        float kind = terrainHash(cid + 3.7);
        vec3 tint = kind < .58 ? vec3(.80, .90, .80) : kind < .88 ? vec3(1.16, 1.12, .82)
                  : kind < .95 ? vec3(1.95, 1.05, .45) : vec3(2.1, .78, .42);
        vec3 crown = tint * mix(.42, 1.0 + .38 * lit * cd, inCrown) * (.9 + .2 * terrainHash(cid + 11.0));
        float cfw = fwidth(cp.x) + fwidth(cp.y);
        // 遠くでは平均の明るさへ、真近では立体の木と重ならないよう薄める
        crown = mix(crown, vec3(.86, .9, .82), smoothstep(.25, .75, cfw));
        crown = mix(vec3(.9), crown, .35 + .65 * smoothstep(.012, .05, cfw));
        // 数十mの木立のむら（樹齢・樹種のかたまり）は山を遠くから見ても残る。ミップで自然に平均へ寄る
        float grove = terrainFbm(gp / 19.0 + 3.0);
        vec3 groveC = mix(vec3(.66, .74, .66), vec3(1.22, 1.16, .95), smoothstep(.3, .7, grove));
        natural = mix(natural, natural * crown * groveC, woods);
        // 原：草むらの細かな濃淡、薄（すすき）の明るい群れ、点在する低木
        vec3 tus = texture2D(terrainGrain, gp / 1.6).rgb;
        float gfw = fwidth(gp.x) + fwidth(gp.y);
        // 群れの形は写真素材の濃淡を二つの縮尺・向きで重ねてしきい値で切る（円の繰り返しにしない）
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
        diffuseColor.rgb = mix(diffuseColor.rgb, natural, 1.0 - fieldish);
      }
      {
        // 畦：天端の草（半幅0.45m）と法面（半幅1.0m）。画素が畦より粗い距離では幅を広げて淡くし、色の総量を保つ。
        float ld = terrainLeveeDist(vMapUv);
        float fw = max(fwidth(ld), 1e-3);
        const float topW = .45, bodyW = 1.0;
        float wB = max(bodyW, fw), wT = max(topW, fw);
        float body = (1.0 - smoothstep(wB - fw * .5, wB + fw * .5, ld)) * (bodyW / wB);
        float crest = (1.0 - smoothstep(wT - fw * .5, wT + fw * .5, ld)) * (topW / wT);
        // 法面の向きを距離場の勾配から求め、朝日（東南東）に向く側を明るく、反対側を暗くする。
        vec2 du = vec2(1.0 / ${leveeW.toFixed(1)}, 0.0), dv = vec2(0.0, 1.0 / ${leveeH.toFixed(1)});
        vec2 grad = vec2(terrainLeveeDist(vMapUv + du) - terrainLeveeDist(vMapUv - du),
                         -(terrainLeveeDist(vMapUv + dv) - terrainLeveeDist(vMapUv - dv)));
        float facing = dot(normalize(grad + 1e-5), normalize(vec2(.92, .40)));
        float sharp = 1.0 - smoothstep(.25, .9, fw);
        vec2 gp = vec2(vMapUv.x * ${sizeX.toFixed(2)}, (1.0 - vMapUv.y) * ${sizeZ.toFixed(2)});
        vec3 tuft = texture2D(terrainGrain, gp / 1.3).rgb;
        vec3 leveeGrass = vec3(.098, .128, .046) * (1.0 + (tuft.r - .5) * .9 * sharp);
        vec3 leveeSide = leveeGrass * (1.0 - facing * .42 * sharp);
        vec3 levee = mix(leveeSide, leveeGrass * 1.06, crest / max(body, 1e-3));
        diffuseColor.rgb = mix(diffuseColor.rgb, levee, body * mix(.35, .92, sharp) * (1.0 - wild));
        // 畦の裾に湿った土の細い筋（近景のみ）
        float foot = (smoothstep(bodyW - .05, bodyW + .1, ld) - smoothstep(bodyW + .25, bodyW + .7, ld)) * sharp;
        diffuseColor.rgb *= 1.0 - .22 * foot * (1.0 - wild);
      }
      {
        // 川：岸までの符号付き距離(水中が負)から、水面・砂利の岸・湿った草を鋭く描く。
        float ws = texture2D(terrainWater, vMapUv).r * 24.0 - 12.0;
        float wfw = max(fwidth(ws), 1e-3);
        vec2 wp = vec2(vMapUv.x * ${sizeX.toFixed(2)}, (1.0 - vMapUv.y) * ${sizeZ.toFixed(2)});
        float wet = 1.0 - smoothstep(-wfw * .5, wfw * .5, ws);
        float gw = max(1.1, wfw);
        float gravel = (1.0 - smoothstep(gw - wfw * .5, gw + wfw * .5, ws)) * (1.1 / gw);
        float damp = 1.0 - smoothstep(1.0, 3.4, ws);
        vec3 pebble = texture2D(terrainGrain, wp / 1.1).rgb;
        diffuseColor.rgb *= 1.0 - .28 * damp;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .235, .18) * (.75 + .5 * pebble.g), gravel * .9);
        // 水面：浅い縁は川底の色、中ほどは深い色。さざ波で揺らし、浅い角度ほど空を映す
        float depth = clamp(-ws / 2.6, 0.0, 1.0);
        vec3 ripple = texture2D(terrainGrain, mat2(.9, .43, -.43, .9) * wp * vec2(.45, 1.4)).rgb;
        vec3 waterC = mix(vec3(.085, .085, .06), vec3(.018, .036, .042), depth) * (.85 + .3 * ripple.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, waterC, wet);
        float facingCam = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0);
        float fres = .02 + .16 * pow(1.0 - facingCam, 5.0);
        totalEmissiveRadiance += wet * fres * vec3(.20, .25, .29) * (.7 + .6 * ripple.g);
        // 水を張った田は浅い角度で空を映す（苗の間の水面）
        float paddy = texture2D(terrainWater, vMapUv).g * smoothstep(.17, .24, texture2D(terrainCover, vMapUv).r) * (1.0 - wild);
        float fresP = .02 + .16 * pow(1.0 - facingCam, 4.0);
        totalEmissiveRadiance += paddy * (1.0 - wet) * fresP * vec3(.30, .34, .37) * (.85 + .3 * ripple.g);
      }
    `);
  };
}

// 近接時のみ、カメラの周囲に刈株を立てる。セルに固定した種で再訪時も配置が一致する。
