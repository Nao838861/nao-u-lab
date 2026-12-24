// 部品ごとの三角形数。add() の呼び出し元の行と gl で集める
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = process.argv[2], port = 21000 + process.pid % 9000;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1500));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 90000, args: ['--use-angle=d3d11'] });
try { const p = await b.newPage(); await p.setRequestInterception(true); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('request', async (q) => { if (/js\/lords\.js/.test(q.url())) { let s = (await import('node:fs')).readFileSync(path.join(root, 'site/js/lords.js'), 'utf8'); globalThis.S = s; const m = s.match(/(const add = |function add\()/); if (!m) console.log('add なし'); } q.continue(); });
  await p.goto(`http://localhost:${port}/hikari.html?game`); await p.waitForFunction('window.__ready', { timeout: 60000 });
  console.log(await p.evaluate(async () => { const { loadHeads } = await import('./js/heads.js'), { saihai } = await import('./js/hero.js'), H = await loadHeads(), o = {}, P = Array.prototype.push;
    Array.prototype.push = function (...a) { const g = a[0]; if (g && g.isBufferGeometry) { const n = (g.index ? g.index.count : g.attributes.position.count) / 3, L = new Error().stack.split('\n').slice(2, 6).map((x) => (x.match(/at (\S+) .*\/(\w+)\.js:(\d+):(\d+)/) || x.match(/()\/(\w+)\.js:(\d+):(\d+)/) || []).slice(1).join(':')).filter(Boolean).join(' < '); o[L] = (o[L] ?? 0) + n; } return P.apply(this, a); };
    LD.lordKit('sakon', H, true, saihai); Array.prototype.push = P; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 45).map((x) => x[1] + '  ' + x[0]).join('\n'); })); } finally { await b.close(); srv.kill(); }
