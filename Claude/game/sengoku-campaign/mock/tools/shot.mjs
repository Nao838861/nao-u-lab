// 使い方: node tools/shot.mjs "<query>" <out.png> [w] [h] [wait秒] [js式]
// http://mock.local/ を game/ フォルダで返す（関ヶ原など隣のフォルダも読める）
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const [query = '', out = 'shot.png', w = 1600, h = 900, wait = 8, expr = ''] = process.argv.slice(2);
const browser = await puppeteer.launch({ headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: +w, height: +h });
await page.setRequestInterception(true);
page.on('request', (req) => {
  const u = new URL(req.url());
  if (u.host !== 'mock.local') return req.continue();
  const f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) return req.respond({ status: 404, body: 'not found' });
  req.respond({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
});
page.on('console', (m) => { if (m.type() !== 'log' || /error|warn/i.test(m.text())) console.log('[console]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto('http://mock.local/sengoku-campaign/mock/index.html' + query, { waitUntil: 'load', timeout: 180000 });
await new Promise((r) => setTimeout(r, +wait * 1000));
if (expr) { const v = await page.evaluate(expr); if (v !== undefined) console.log('[eval]', typeof v === 'string' ? v : JSON.stringify(v)); await new Promise((r) => setTimeout(r, 4000)); }
await page.screenshot({ path: out });
await browser.close();
