// 冒頭の実写寄りの三カット。地図の札（battle.js の CINE.opening）の時計に合わせ、後ろの戦場でカメラだけを動かす。
import * as THREE from 'three';
const V3 = THREE.Vector3, cl = (v) => Math.min(1, Math.max(0, v)), ez = (v) => { v = cl(v); return v * v * (3 - 2 * v); }, WARM = .8; // 地図が覆っている間に .8 秒だけ先に構え、近景の兵を出しておく
export const CUTS3D = [[7.2, 'rank'], [8.4, 'kiba'], [9.6, 'rise'], [14.4, null]];
export function makeOpening(A) {
  let cur = -1, shot = null; const { troops, camera, controls, heightAt } = A;
  const cohorts = (id) => { const w = A.SIM.byId[id]; return (w.cohorts ?? w.parts.flatMap((p) => p.cohorts)).filter((g) => g.n); };
  const front = (id, role, side = 0, back = false) => { const gs = cohorts(id), y = gs[0].yaw ?? 0, f = [Math.sin(y), Math.cos(y)], n = gs.length, mx = gs.reduce((s, g) => s + g.x, 0) / n, mz = gs.reduce((s, g) => s + g.z, 0) / n, al = (g) => (g.x - mx) * f[0] + (g.z - mz) * f[1], la = (g) => Math.abs((g.x - mx) * f[1] - (g.z - mz) * f[0] - side), L = gs.filter((g) => role(g.role)); return { f, g: (L.length ? L : gs).sort((a, b) => (back ? al(a) - al(b) : al(b) - al(a)) + (la(a) - la(b)) * 1.5)[0] }; };
  const near = (g, r) => troops.agents.all().filter((a) => a.ex > .3 && Math.hypot(a.x - g.x, a.z - g.z) < r);
  const on = (x, z, h) => new V3(x, heightAt(x, z) + h, z);
  const make = {
    // 最前列の前を、列に沿って滑る。槍と顔が次々に流れる
    rank(o = { id: 'fukushima', role: (r) => r !== 'kiba' && r !== 'nimotsu' && r !== 'teppo', v: 3.2, h: 1.62, gap: 2.7, look: 1.75, fov: 31, dir: 1 }) {
      const { f, g } = front(o.id, o.role), r = [f[1] * o.dir, -f[0] * o.dir]; let F = null;
      return { fov: o.fov, clear: 5, mist: .8, step(t, k) { if (F === null || t < 0) { const L = near(g, 26).map((a) => (a.x - g.x) * f[0] + (a.z - g.z) * f[1]).sort((a, b) => b - a); F = L[Math.min(L.length - 1, 4)] ?? 6; } const s = -7 + o.v * t, d = F + o.gap; return [on(g.x + f[0] * d + r[0] * s, g.z + f[1] * d + r[1] * s, o.h), on(g.x + f[0] * (F - 1.2) + r[0] * (s + 7), g.z + f[1] * (F - 1.2) + r[1] * (s + 7), o.look)]; } };
    },
    kiba() { return make.rank({ id: 'ii', role: (r) => r === 'kiba', v: 3.0, h: 1.75, gap: 4.6, look: 2.15, fov: 31, dir: -1 }); },
    // 一人の背中から頭上へ出て、隊列の上を敵陣へ
    rise() {
      const { f, g } = front('ukita', (r) => r !== 'kiba' && r !== 'nimotsu', 0, true), fg = cohorts('fukushima'), FX = fg.reduce((s, q) => s + q.x, 0) / fg.length, FZ = fg.reduce((s, q) => s + q.z, 0) / fg.length; let a = null, G = 0;
      return { fov: 40, clear: 4, mist: 1, step(t) {
        if (!a || t < 0) { const L = near(g, 45); let b = null; for (const q of L) { const px = q.x - f[0] * 3 + f[1] * .5, pz = q.z - f[1] * 3 - f[0] * .5; let s = Math.hypot(q.x - g.x, q.z - g.z) * .02 + .10 * ((q.x - g.x) * f[0] + (q.z - g.z) * f[1]); for (const w of L) if (w !== q) { const e = Math.hypot(w.x - px, w.z - pz); if (e < 1.5) s += 3 * (1.5 - e); } if (!b || s < b.s) b = { s, q }; } a = b ? { x: b.q.x, z: b.q.z } : { x: g.x, z: g.z }; G = heightAt(a.x, a.z); }
        const k = Math.max(0, t) / 4.8, e = ez((k - .10) / .82), h = 2.1 * (40 / 2.1) ** e, q = cl((k - .18) / .82), run = 95 * q * q * (1.5 - .5 * q), b = -2.6 + run + .25 * t, n = 6 * 50 ** e, x = a.x + f[0] * b + f[1] * .5, z = a.z + f[1] * b - f[0] * .5;
        this.fov = 40 - 20 * ez((k - .30) / .65); this.clear = e < .3 ? 4 : 0; this.mist = 1 - .75 * ez((k - .15) / .7);
        const p = new V3(x, Math.max(G, heightAt(x, z) - 1) + h, z), l = new V3(x + f[0] * n, G + 1.65 + (h - 1.65) * .42 * e, z + f[1] * n), d = Math.hypot(FX - x, FZ - z); l.lerp(new V3(x + (FX - x) / d * n, heightAt(FX, FZ) + h * (1 - n / d), z + (FZ - z) / d * n), ez((k - .25) / .5)); return [p, l]; } };
    },
  };
  return { get view() { return shot; },
    // t は札が出てからの秒。戻り値は、今コマでカメラを動かしたか
    step(t) {
      let i = -1; for (let j = 0; j < CUTS3D.length; j++) if (t >= CUTS3D[j][0] - (j ? 0 : WARM)) i = j;
      if (i < 0 || !CUTS3D[i][1]) return false;
      const first = i !== cur; if (first) { cur = i; shot = make[CUTS3D[i][1]](); troops.fresh = 1; A.eng.fresh = 1; }
      const [p, l] = shot.step(t - CUTS3D[i][0]); camera.position.copy(p); controls.target.copy(l); if (camera.fov !== shot.fov) { camera.fov = shot.fov; camera.updateProjectionMatrix(); } camera.lookAt(l); return true; } };
}
