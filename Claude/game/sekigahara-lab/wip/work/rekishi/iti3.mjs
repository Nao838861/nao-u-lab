// 札が指す物の画面上の位置を、コマごとに書き出す
import { at } from './michi3.mjs'; import { heightAt } from './dem.mjs'; import fs from 'node:fs';
const P = { field: [-128, .2, -607], river: [-245, .2, -664], shadow: [-186, .5, -622], narabi: [-160, .5, -640], soldier: [-187, 1.9, -621] }, o = {};
for (const k in P) o[k] = []; for (let f = 0; f < 2160; f++) { const c = at(f), s = (a, b) => a.map((v, i) => v - b[i]), n = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], F = n(s(c.l, c.p)), R = n(X(F, [0, 1, 0])), U = X(R, F), g = 540 / Math.tan(c.fov * Math.PI / 360);
  for (const k in P) { const [x, h, z] = P[k], v = s([x, heightAt(x, z) + h, z], c.p), d = D(v, F); o[k].push([Math.round(960 + D(v, R) / d * g), Math.round(540 - D(v, U) / d * g)]); } }
fs.writeFileSync('tmp/iti3.json', JSON.stringify(o)); for (const k in o) console.log(k, [300, 500, 700, 900, 1080, 1200, 1350, 1500, 1650, 1799].map((f) => o[k][f].join(',')).join('  '));
