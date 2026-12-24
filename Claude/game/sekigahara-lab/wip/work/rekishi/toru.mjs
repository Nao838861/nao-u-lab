// どの版でも同じ場所・同じカメラ・同じ時刻で一コマずつ撮る
// node toru.mjs <hash> <出力フォルダ> <道の.mjs> <始コマ> <終コマ(含まない)> [--step n] [--warm n] [--w 1920 --h 1080] [--q ultra]
// 道の .mjs は export at(f) => { t:秒, p:[x,y,z], l:[x,y,z], fov } を持つ。時刻の無い最初の静止版は t を使わない
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL, fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), here = path.dirname(fileURLToPath(import.meta.url));
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const [hash, out, michi, f0, f1] = [a[0], path.resolve(a[1]), path.resolve(a[2]), +a[3], +a[4]], step = +opt('step', 1), W = +opt('w', 1920), H = +opt('h', 1080), q = opt('q', 'ultra');
const { at } = await import(pathToFileURL(michi)); fs.mkdirSync(out, { recursive: true });
const lab = fs.existsSync(`${here}/v/${hash}/sekigahara-lab`), root = lab ? `${here}/v/${hash}/sekigahara-lab/site` : `${here}/v/${hash}/sekigahara`, page = lab ? `?q=${q}` : fs.existsSync(root + '/dev.html') ? 'dev.html' : 'index.html';
const port = 21000 + process.pid % 30000, srv = spawn('python', [`${here}/serve.py`, String(port), root], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1000));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), T0 = Date.now(), sec = () => ((Date.now() - T0) / 1000).toFixed(1);
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log('ERR', m.text().slice(0, 300)));
  await p.setViewport({ width: W, height: H }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; let r = 1600; Math.random = () => { r = (r + 0x6D2B79F5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await p.goto(`http://127.0.0.1:${port}/${page}`, { timeout: 90000 }); await p.waitForFunction('window.__ready === true && window.__g', { timeout: 90000 }); console.log(hash, 'ready', sec());
  await p.addStyleTag({ content: 'body>*:not(:has(canvas)):not(canvas){display:none!important}#view~*,#labels,#card,#start,header,aside,footer,nav{visibility:hidden!important;opacity:0!important}' });
  const seg = +opt('seg', f0), s = at(seg), warm = +opt('warm', 60);
  const info = await p.evaluate(async (s, warm) => {
    const g = window.__g, dt = 1 / 30; if (g.play) { document.getElementById('start') && (document.getElementById('start').hidden = true); g.play.autoCam = false; const S = window.__seek ?? g.seek; await S(s.t - warm * dt * s.rate, false); g.setPlaying(true); }
    g.controls.enableDamping = false; g.controls.minDistance = 0; g.controls.maxPolarAngle = 3; g.camera.near = Math.min(g.camera.near, .3);
    window.__pre = () => { const c = window.__c; g.camera.fov = c.fov; g.camera.updateProjectionMatrix(); g.camera.position.set(...c.p); g.controls.target.set(...c.l); g.camera.lookAt(g.controls.target); g.camera.updateMatrixWorld(); };
    window.__one = (c) => { window.__c = c; window.__target = c.t; window.__pre(); window.__loop(); };
    for (let i = warm; i > 0; i--) window.__one({ ...s, t: s.t - i * dt * s.rate });
    return { t: window.__sim?.().t, ground: g.heightAt(s.p[0], s.p[2]) };
  }, s, warm); console.log('warm', sec(), JSON.stringify(info));
  // 区間の途中から撮る時も、区間の頭から同じコマ数だけ進めて、兵の歩みの続きを合わせる
  for (let f = seg; f < f0; f += 40) await p.evaluate((C) => { for (const c of C) window.__one(c); }, Array.from({ length: Math.min(40, f0 - f) }, (_, i) => at(f + i)));
  for (let f = f0; f < f1; f += step) { const c = at(f); await p.evaluate((c, n) => { for (let i = 0; i < n; i++) window.__one(c); }, c, +opt('rep', step > 1 ? 6 : 1)); await p.screenshot({ path: `${out}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
  console.log('done', sec(), JSON.stringify(await p.evaluate(() => ({ t: window.__sim?.().t, tri: window.__g.renderer?.info?.render ?? window.__g.eng?.r?.info?.render, hero: window.__g.troops?.agents?.count }))));
} finally { await b.close(); srv.kill(); }
