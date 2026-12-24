// p232 を影だけ・本体だけに分けて同じ瞬間で撮る。node lodbun.mjs <版> <場面番号,…> [選び方,…]  → out/bun/<場面>_<姿勢>_<選び方>.rgb と三角形の数
import { open, serve, launch, scene, SC, OPT } from './lib.mjs'; import fs from 'node:fs'; import { hook } from './hook.mjs';
const [d, idx, vs = 'base,shadow,body,both,base2'] = process.argv.slice(2), S = await serve([d]), b = await launch(), O = OPT + '/out/bun'; fs.mkdirSync(O, { recursive: true });
const V = { base: 'false', base2: 'false', shadow: '"shadow"', body: '"body"', both: 'true' }, left = () => 94 - process.uptime();
const grab = (p) => p.evaluate(() => { step(1); const gl = __g.eng.r.getContext(), w = 3840, h = 2160, a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); const u = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < a.length; i += 4) { u[j++] = a[i]; u[j++] = a[i + 1]; u[j++] = a[i + 2]; } let s = ''; for (let i = 0; i < u.length; i += 49152) s += btoa(String.fromCharCode(...u.subarray(i, i + 49152))); return s; });
try { const p = await open(b, `http://localhost:${S.P0}/?q=ultra`); await p.evaluate(hook);
  for (const ix of idx.split(',')) { const n = Object.keys(SC)[+ix]; if (left() < 20) { console.log('時間切れ', ix); break; } await scene(p, n, 20);
    for (const ph of [0, 1]) { if (ph) await p.evaluate(() => { window.__dt = 1 / 60; __g.troops.lodq = false; step(23); }); await p.evaluate(() => { window.__dt = 1e-5; }); const T = [];
      for (const v of vs.split(',')) { if (left() < 5) { console.log('時間切れ', ix, ph, v); break; } await p.evaluate(`__g.troops.lodq=${V[v]};step(20)`); const r = await p.evaluate(() => meas(1)); fs.writeFileSync(`${O}/${ix}_${ph}_${v}.rgb`, Buffer.from(await grab(p), 'base64')); T.push(v + ' ' + (Object.values(r.tri).reduce((x, y) => x + y, 0) / 1e6).toFixed(2) + 'M'); }
      console.log(ix, n, '姿勢' + ph, T.join(' '), process.uptime().toFixed(0) + 's'); await p.evaluate(() => { window.__dt = 1 / 60; }); } }
} finally { await b.close(); S.stop(); }
