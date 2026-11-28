// 地表画像は数kmの色と区画を、写真素材は手の届く距離の藁・土・落葉を受け持つ。
// 畦は地表画像に焼かず、畦の中心線までの距離場(levee)から描く。寄っても線が細く鋭く、遠くでは同じ量の色に溶ける。
export function applyGroundDetail(material, coverage, grain, sizeX, sizeZ, levee) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.terrainCover = { value: coverage };
    shader.uniforms.terrainGrain = { value: grain };
    shader.uniforms.terrainLevee = { value: levee };
    shader.vertexShader = 'varying float terrainDepth;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nterrainDepth = -mvPosition.z;');
    shader.fragmentShader = `
      uniform sampler2D terrainCover;
      uniform sampler2D terrainGrain;
      uniform sampler2D terrainLevee;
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
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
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
        float field = smoothstep(.30, .79, cover.r + (fine.g - .5) * .18);
        float water = 1.0 - smoothstep(.04,.14,cover.r);
        float dirt = 1.0 - smoothstep(-.65,.65,cover.b * 14.0 - 4.0 + (fine.g - .5) * .95);
        float forest = smoothstep(.93,1.18,diffuseColor.g / max(.01,diffuseColor.r))
                     * (1.0 - smoothstep(.10,.19,diffuseColor.r));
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
        ground += vec3(.112,.066,.018) * stub * field;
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
        // 畦：天端の草（半幅0.45m）と法面（半幅1.0m）。画素が畦より粗い距離では幅を広げて淡くし、色の総量を保つ。
        float ld = terrainLeveeDist(vMapUv);
        float fw = max(fwidth(ld), 1e-3);
        const float topW = .45, bodyW = 1.0;
        float wB = max(bodyW, fw), wT = max(topW, fw);
        float body = (1.0 - smoothstep(wB - fw * .5, wB + fw * .5, ld)) * (bodyW / wB);
        float crest = (1.0 - smoothstep(wT - fw * .5, wT + fw * .5, ld)) * (topW / wT);
        // 法面の向きを距離場の勾配から求め、朝日（東南東）に向く側を明るく、反対側を暗くする。
        vec2 du = vec2(1.0 / 4020.0, 0.0), dv = vec2(0.0, 1.0 / 2571.0);
        vec2 grad = vec2(terrainLeveeDist(vMapUv + du) - terrainLeveeDist(vMapUv - du),
                         -(terrainLeveeDist(vMapUv + dv) - terrainLeveeDist(vMapUv - dv)));
        float facing = dot(normalize(grad + 1e-5), normalize(vec2(.92, .40)));
        float sharp = 1.0 - smoothstep(.25, .9, fw);
        vec2 gp = vec2(vMapUv.x * ${sizeX.toFixed(2)}, (1.0 - vMapUv.y) * ${sizeZ.toFixed(2)});
        vec3 tuft = texture2D(terrainGrain, gp / 1.3).rgb;
        vec3 leveeGrass = vec3(.150, .142, .060) * (1.0 + (tuft.r - .5) * .9 * sharp);
        vec3 leveeSide = leveeGrass * (1.0 - facing * .42 * sharp);
        vec3 levee = mix(leveeSide, leveeGrass * 1.06, crest / max(body, 1e-3));
        diffuseColor.rgb = mix(diffuseColor.rgb, levee, body * .92);
        // 畦の裾に湿った土の細い筋（近景のみ）
        float foot = (smoothstep(bodyW - .05, bodyW + .1, ld) - smoothstep(bodyW + .25, bodyW + .7, ld)) * sharp;
        diffuseColor.rgb *= 1.0 - .22 * foot;
      }
    `);
  };
}

// 近接時のみ、カメラの周囲に刈株を立てる。セルに固定した種で再訪時も配置が一致する。
export function nearbyStubble(THREE, scene, image, sizeX, sizeZ, heightAt, leveeImage) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(image.width / 2);
  canvas.height = Math.ceil(image.height / 2);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  // 畦の符号付き距離は原寸で読む（畦の幅は約2mで、半分の解像度では足りない）。描画と同じく補間してから絶対値の最小をとる
  const LW = leveeImage.width, LH = leveeImage.height;
  const lc = document.createElement('canvas'); lc.width = LW; lc.height = LH;
  const lctx = lc.getContext('2d', { willReadFrequently: true });
  lctx.drawImage(leveeImage, 0, 0);
  const leveeRGBA = lctx.getImageData(0, 0, LW, LH).data;
  const leveeAt = (px, pz) => {
    const fx = (px / sizeX + .5) * LW - .5, fz = (pz / sizeZ + .5) * LH - .5;
    const x0 = Math.max(0, Math.min(LW - 2, Math.floor(fx))), z0 = Math.max(0, Math.min(LH - 2, Math.floor(fz)));
    const tx = fx - x0, tz = fz - z0, n = (z0 * LW + x0) * 4, m = n + LW * 4;
    let d = 8;
    for (let c = 0; c < 3; c++) {
      const top = leveeRGBA[n + c] * (1 - tx) + leveeRGBA[n + 4 + c] * tx, bottom = leveeRGBA[m + c] * (1 - tx) + leveeRGBA[m + 4 + c] * tx;
      d = Math.min(d, Math.abs((top * (1 - tz) + bottom * tz) / 255 * 16 - 8));
    }
    return d;
  };
  const pos = [], colors = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, x = .055 * Math.cos(a), z = .055 * Math.sin(a), h = .11 + (i % 4) * .035;
    const dx = .012 * Math.cos(a + 1.2), dz = .012 * Math.sin(a + 1.2);
    pos.push(x-dx,0,z-dz, x+dx,0,z+dz, x*1.8,h,z*1.8);
    colors.push(.06,.033,.009, .12,.075,.024, .24,.16,.055);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float distanceToTuft = length((modelViewMatrix * instanceMatrix[3]).xyz);
      transformed *= 1.0 - smoothstep(22.0, 42.0, distanceToTuft);
    `);
  };
  const steps = 22, cellSize = 2.4, perCell = 5;
  const mesh = new THREE.InstancedMesh(geometry, material, (steps * 2 + 1) ** 2 * perCell);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.count = 0;
  scene.add(mesh);
  let lastX, lastZ;
  const dummy = new THREE.Object3D();
  return function update(x, y, z) {
    mesh.visible = y - heightAt(x,z) < 48;
    if (!mesh.visible) return;
    const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
    if (lastX !== undefined && Math.abs(lastX-cx) < 4 && Math.abs(lastZ-cz) < 4) return;
    lastX = cx; lastZ = cz;
    let count = 0;
    for (let j = cz-steps; j <= cz+steps; j++) for (let i = cx-steps; i <= cx+steps; i++) {
      let seed = Math.imul(i + 8192, 73856093) ^ Math.imul(j + 8192, 19349663);
      const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
      for (let k=0; k<perCell; k++) {
        const px = (i + random()) * cellSize, pz = (j + random()) * cellSize;
        const u = Math.floor((px / sizeX + .5) * canvas.width), v = Math.floor((pz / sizeZ + .5) * canvas.height);
        if (u<0 || v<0 || u>=canvas.width || v>=canvas.height) continue;
        const n = (v * canvas.width + u) * 4;
        if (pixels[n] < 165 || pixels[n+2] < 135 || leveeAt(px, pz) < 1.3) continue;
        dummy.position.set(px,heightAt(px,pz),pz);
        dummy.rotation.y = random() * Math.PI * 2;
        dummy.scale.setScalar(.65 + random() * .85);
        dummy.updateMatrix();
        mesh.setMatrixAt(count++,dummy.matrix);
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  };
}
