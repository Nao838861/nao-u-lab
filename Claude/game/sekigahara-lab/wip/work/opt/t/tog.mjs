// 一つの版を起動し、画面の中で切り替えて前後を比べる（起動が一度で済む）。node tog.mjs <版> <切替名,…> [場面番号,…] [品質] [組] [コマ] [画も=1]
import { open, serve, launch, scene, SC, st, OPT } from './lib.mjs'; import fs from 'node:fs'; import { hook } from './hook.mjs';
const T0 = Date.now(), left = () => 92000 - (Date.now() - T0), [d, tn, idx = '0,2', q = 'ultra', K = '3', M = '8', img = '1'] = process.argv.slice(2), S = await serve([d.split("?")[0]]), b = await launch(), names = Object.keys(SC);
const TG = { // [切(前), 入(後)]
  cull: ['__g.eng.cull.on=false', '__g.eng.cull.on=true'],
  vol: ['__g.eng.volCap=false;__g.eng.resize()', '__g.eng.volCap=true;__g.eng.resize()'],
  volt: ['__g.eng.volCap=false;__g.eng.volT=false;__g.eng.resize()', '__g.eng.volCap=true;__g.eng.volT=true;__g.eng.resize()'],
  taau75: ['__g.eng.taau=0;__g.eng.resize()', '__g.eng.taau=.75;__g.eng.resize()'],
  taau67: ['__g.eng.taau=0;__g.eng.resize()', '__g.eng.taau=.6667;__g.eng.resize()'],
  voln: ['__g.U.uVN.value=1', '__g.U.uVN.value=.3'],
  kumo: ['__g.eng.p.vol.define({CLOUDS:__g.eng.Q.clouds})', '__g.eng.p.vol.define({CLOUDS:0})'],
  hosu: ['__g.eng.p.vol.define({STEPS:__g.eng.Q.vol})', '__g.eng.p.vol.define({STEPS:4})'],
  volk: ['__g.U.uVK.value.set(4,0)', '__g.U.uVK.value.set(1.75,30)'],
  pal: ['__g.troops.setPal(false)', '__g.troops.setPal(true)'],
  hlod: ['__g.troops.heroLod=false', '__g.troops.heroLod=true'],
  dof: ['SH("dof",0)', 'SH("dof",1)'],
};
const cap = (p, o, f) => p.evaluate(() => { step(1); const gl = __g.eng.r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); const u = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < a.length; i += 4) { u[j++] = a[i]; u[j++] = a[i + 1]; u[j++] = a[i + 2]; } let s = ''; for (let i = 0; i < u.length; i += 49152) s += btoa(String.fromCharCode(...u.subarray(i, i + 49152))); return { w, h, s }; }).then((r) => { fs.mkdirSync(o, { recursive: true }); fs.writeFileSync(`${o}/${f}.rgb`, Buffer.from(r.s, 'base64')); fs.writeFileSync(`${o}/size.txt`, `${r.w} ${r.h}`); });
try { const p = await open(b, `http://localhost:${S.P0}/?q=${q}&${d.split("?")[1] ?? ""}`); await p.evaluate(hook); console.log('読込', ((Date.now() - T0) / 1000).toFixed(0) + 's');
  await p.evaluate(() => { const D = __g.eng.p.dof.mat, now = D.fragmentShader; window.SH = (k, on) => { const m = __g.eng.p[k].mat, s = on ? now : now.replace(/int dn=[^;]*;/, 'int dn=DOFN;'); if (m.fragmentShader !== s) { m.fragmentShader = s; m.needsUpdate = true; } }; });
  for (const ix of idx.split(',')) { if (left() < 12000) { console.log('時間切れ', ix); break; } const n = names[+ix]; await scene(p, n, 16); for (const t of tn.split(',')) { const R = [0, 1].map(() => ({ tot: [], pass: {}, tri: 0 })); for (let k = 0; k < +K && left() > 6000; k++) for (const i of [0, 1]) { await p.evaluate(TG[t][i] + ';0'); const r = await p.evaluate((M) => meas(M), +M), T = {}; for (const k in r.f) for (const F in r.f[k]) { T[F] = (T[F] ?? 0) + r.f[k][F]; (R[i].pass[k] ??= []).push(r.f[k][F]); } R[i].tot.push(...Object.values(T)); R[i].tri = Object.values(r.tri).reduce((x, y) => x + y, 0) / 1e6; }
      const a = R.map((r) => st(r.tot)), f = (g) => a.map(g).map((x) => (x ?? 0).toFixed(1)).join('→'); console.log(`${n} ${t}: GPU下20% ${f((x) => x.p20)} 中央 ${f((x) => x.p50)} 95% ${f((x) => x.p95)} 三角形 ${R.map((r) => r.tri.toFixed(1)).join('→')}M｜` + Object.keys(R[0].pass).map((k) => [k, ...R.map((r) => st(r.pass[k] ?? [0]).p20)]).filter((x) => Math.abs(x[1] - x[2]) > .12).sort((x, y) => y[1] - x[1]).map(([k, x, y]) => `${k} ${x.toFixed(2)}→${y.toFixed(2)}`).join(' '));
      if (img === '1' && left() > 9000) { await p.evaluate(() => { window.__keep = window.__dt; window.__dt = 1e-5; }); for (const i of [0, 1]) { const nm = `${ix}_${t}_${['a', 'b'][i]}`, o = `${OPT}/out/tog_${d}`; if (fs.existsSync(`${o}/${nm}.rgb`) && i === 0 && globalThis['s' + nm]) { await p.evaluate(TG[t][i] + ';step(24)'); await cap(p, o, `${ix}_${t}_z`); } else { globalThis['s' + nm] = 1; await p.evaluate(TG[t][i] + ';step(24)'); await cap(p, o, nm); await p.evaluate('step(1)'); await cap(p, o, nm + '1'); } } await p.evaluate(() => { window.__dt = window.__keep; }); } } }
} finally { await b.close(); S.stop(); }
