// 戦の結び：大将の背中 → 野に残された旗 → 夕暮れの盆地。一小節2.4秒で六小節。曲は data/epilogue.js（tools/epilogue.mjs で焼く）
// 本物の戦場をそのまま使い、日の高さだけを夕暮れに寄せる。戦況の計算には触れない。見終えても最後の画は動き続け、その上に結果を出す
export const EPILOGUE = { len: 14.4, cuts: [0, 4.8, 9.6], words: { E: 'その日、天下は決した。', W: 'もう一つの天下。', D: '天下は、どこへ。' } };
const WEST = [-.961, .276], cl = (k) => Math.max(0, Math.min(1, k)), ez = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
export function makeEpilogue(A, winner) {
  const { THREE, world, troops, camera, controls, heightAt } = A, V3 = THREE.Vector3;
  const P = { ending: true, dark: false, T: 0, i: -1, hold: true, view: { mist: 1, slow: 1, rate: 1, focus: 60, dof: 0, clear: 0, film: 0, air: 0, dusk: 1, duskEl: .09, envT: 16.93 * 3600 } };
  const hero = { E: 'ieyasu', W: 'ishida' }[winner]; let step = null, flags = null;
  const at = (X, Z, u, a, b, h, g = heightAt(X, Z)) => new V3(X + u[0] * a - u[1] * b, g + h, Z + u[1] * a + u[0] * b), above = (p, m) => { p.y = Math.max(p.y, heightAt(p.x, p.z) + m); return p; };
  const CUTS = [
    () => { // 大将の背中から馬印の高さまで昇り、夕もやに沈む軍勢を見渡す
      const l = hero && A.lead(hero); if (!l) return null; const u = [-.80, .60], G = heightAt(l.x, l.z); troops.agents.still = true; P.view.clear = 5; P.view.haze = 3; A.setFov(36);
      return (t) => { const e = ez(t / 5.6), p = above(at(l.x, l.z, u, -6 - 9.5 * e, -1.8 + .8 * e, 2.6 + 8.8 * e * e, G), 1.2), q = at(l.x, l.z, u, 70, 6 - e, 5 - 3 * e, G), f = ez((t - 1) / 2); P.view.low = [.004, 14 - 6 * e, .00003 - .00001 * e]; P.view.haze = 3 - 1.1 * e; P.view.focus = 6.4 + 60 * f; P.view.dof = .5 * (1 - f); return [p, q]; }; },
    () => { // 野に残された旗。低い日が草を透かす
      const [X, Z] = [-2350, 50], G = heightAt(X, Z); banners([X, Z]); world.grassFar(2.3); A.setFov(38); P.view.clear = 5; P.view.haze = 3; P.view.low = [.004, 8, .00003];
      return (t) => { const p = above(at(X, Z, WEST, -10.4 + .34 * t, 1.6 - .22 * t, 1.2 + .05 * t, G), .9), q = at(X, Z, WEST, 14, 0, 2.6 + .03 * t, G); P.view.focus = 11; P.view.dof = .45; return [p, q]; }; },
    () => { // もやの盆地を見渡す高み。結果が出た後も、止まらずにゆっくり流れる
      A.setFov(34); P.view.haze = 2.6; P.view.warm = 3; P.view.low = [.006, 14, .00003]; P.view.cloud = .31;
      return (t) => { const b = ez((t - 2.6) / 4); P.view.haze = 2.6 - 1.1 * b; P.view.warm = 3 - 2.2 * b; P.view.duskEl = .10 + .03 * b; /* 題字の後、空の青が戻って一枚絵になる */ const d = 260 * Math.log1p(t / 12), p = new V3(-900 - d * .75, 0, -1200 - d * .35), q = new V3(-3000 - d * .3, 0, 500); p.y = heightAt(-900, -1200) + 260 - d * .06; q.y = heightAt(-3000, 500); P.view.focus = 900; P.view.dof = 0; return [p, q]; }; },
  ];
  // 旗。予告編の結びと同じ所に、傾けて数本
  function banners(o) {
    if (flags) { for (const m of flags) m.visible = !!o; return; } if (!o) return; const [X, Z] = o, C = (c) => new THREE.Color(c);
    const make = (cloth, stripe, torn) => { const p = [], n = [], c = [], tri = (a, b, d, col) => { const N = new V3().subVectors(b, a).cross(new V3().subVectors(d, a)).normalize(); for (const v of [a, b, d]) { p.push(v.x, v.y, v.z); n.push(N.x, N.y, N.z); c.push(col.r, col.g, col.b); } };
      const rod = (a, b, q, col) => { const D = new V3().subVectors(b, a).normalize(), s = new V3(D.y, D.z, D.x).cross(D).normalize(), t = D.clone().cross(s), R = (e, i) => e.clone().addScaledVector(s, Math.cos(i / 7 * 6.283) * q).addScaledVector(t, Math.sin(i / 7 * 6.283) * q); for (let i = 0; i < 7; i++) { tri(R(a, i), R(a, i + 1), R(b, i), col); tri(R(a, i + 1), R(b, i + 1), R(b, i), col); } };
      rod(new V3(0, -.3, 0), new V3(0, 3.5, 0), .019, C('#1d1712')); rod(new V3(-.02, 3.42, 0), new V3(.60, 3.42, 0), .012, C('#1d1712'));
      const f = (i, j) => { const v = j / 26, w = i / 10; return new V3(.02 + w * .55 - .05 * v * v * w, 3.41 - 1.95 * v + (v > .99 ? torn * (.30 * Math.abs(Math.sin(i * 2.3)) + .12 * w) : 0), (.10 * Math.sin(w * 3 + v * 5) + .16 * w * Math.sin(v * 3.4 + 1)) * (.3 + v)); };
      for (let j = 0; j < 26; j++) for (let i = 0; i < 10; i++) { const k = C(j > 4 && j < 8 ? stripe : cloth); tri(f(i, j), f(i, j + 1), f(i + 1, j), k); tri(f(i + 1, j), f(i, j + 1), f(i + 1, j + 1), k); }
      const g = new THREE.BufferGeometry(), k = p.length / 3; for (const [name, a, z] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['armor', new Array(k).fill(0), 1], ['kind', new Array(k).fill(0), 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), z)); return g; };
    const y0 = Math.atan2(-WEST[0], -WEST[1]), put = (a, b, yaw, lean) => [X + WEST[0] * a - WEST[1] * b, Z + WEST[1] * a + WEST[0] * b, y0 + yaw, 1, '#ffffff', 0, lean];
    flags = [world.inst(make('#4a2a78', '#e9e2d2', 1), [put(0, -3.7, .25, .10), put(17, 9, -.5, -.16), put(46, -19, .4, .22)], 2), world.inst(make('#e6dfcf', '#22201d', .7), [put(6, 5.6, -.2, -.13), put(26, -12.5, .6, .30), put(60, 25, .1, .1)], 2), world.inst(make('#b86a1c', '#e9e2d2', 1), [put(13, -8.2, .5, .20), put(36, 16, -.3, -.24)], 2)];
  }
  const clean = () => { A.unlead(); banners(null); world.grassFar(1); troops.agents.still = false; P.view.clear = 0; P.view.warm = 3.4; P.view.duskEl = .09; P.view.cloud = 0; };
  P.cut = (i) => { clean(); let s = CUTS[i](); if (!s) s = CUTS[++i](); /* 大将が戦場を去っていれば、旗から始める */ P.i = i; step = s; A.eng.fresh = 1; troops.fresh = 1; aim(0); };
  function aim(t) { const [p, q] = step(t); camera.position.copy(p); controls.target.copy(q); camera.lookAt(q); }
  P.step = (dt) => { if (P.hold || !step) return; P.T += dt; const w = P.T < EPILOGUE.cuts[1] ? 0 : P.T < EPILOGUE.cuts[2] ? 1 : 2; if (w > P.i) P.cut(w); aim(P.T - EPILOGUE.cuts[P.i]); if (P.i === 2) P.view.rate = 0; };
  P.start = () => { P.cut(0); P.hold = false; P.T = EPILOGUE.cuts[P.i]; };
  P.skip = () => { if (P.T < EPILOGUE.len) { if (P.i < 2) P.cut(2); P.T = EPILOGUE.len; } };
  P.fit = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); A.eng.resize(); };
  P.end = clean;
  return P;
}
