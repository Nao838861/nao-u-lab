// 予告編の仕組みのうち「pull」（実際の戦況の乱戦から真上へ、一続き7.2秒）を、黒帯なしの 16:9・30fps で一コマずつ書き出す
// node toru_pv.mjs <hash> <出力> <始まり秒> <終わり秒> [q]。黒帯の比率と終わりの暗転だけを差し替え、版のファイルは変えない
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), here = path.dirname(fileURLToPath(import.meta.url)), [hash, out, from, to, q = 'ultra'] = process.argv.slice(2);
const root = `${here}/v/${hash}/sekigahara-lab/site`, port = 21000 + process.pid % 30000, srv = spawn('python', [`${here}/serve.py`, String(port), root], { stdio: 'ignore' }); fs.mkdirSync(out, { recursive: true }); await new Promise((r) => setTimeout(r, 1000));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); await p.setViewport({ width: 1920, height: 1080 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.setRequestInterception(true); p.on('request', (r) => { if (/\/js\/pv\.js/.test(r.url())) { let s = fs.readFileSync(root + '/js/pv.js', 'utf8'); if (!s.includes('ASPECT = 2.39')) throw new Error('比率の行が無い'); r.respond({ contentType: 'text/javascript', body: s.replace('ASPECT = 2.39', 'ASPECT = 16 / 9') }); } else r.continue(); });
  await p.goto(`http://127.0.0.1:${port}/?q=${q}`, { timeout: 90000 }); await p.waitForFunction('window.__ready === true', { timeout: 90000 });
  await p.exposeFunction('__shot', (n, d) => fs.writeFileSync(path.join(out, n), Buffer.from(d.split(',')[1], 'base64')));
  console.log(await p.evaluate(async ({ from, to, q }) => {
    const { KEY } = await import('./js/pvlist.js'); KEY.pull.out = 0; window.__startPV(true); for (let i = 0; i < 100 && !window.__pv; i++) await new Promise((r) => setTimeout(r, 100)); const t0 = performance.now(); let n = 0;
    await window.__pv.save({ w: 1920, h: 1080, fps: 30, q, from, to, warm: 10, mute: true, onFrame: async (cv, f, c) => { if (c.key === 'pull') { await window.__shot(String(n++).padStart(5, '0') + '.jpg', cv.toDataURL('image/jpeg', .94)); } } });
    return `${n}枚 ${((performance.now() - t0) / 1000).toFixed(0)}秒`; }, { from: +from, to: +to, q }));
} finally { await b.close(); srv.kill(); }
