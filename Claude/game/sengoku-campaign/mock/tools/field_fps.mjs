// 起動中の通常の観戦画面を計測。node tools/field_fps.mjs [幅 高さ 計測秒数 開始実験室秒 場面名]
import puppeteer from 'puppeteer';
import { FIELD_PRESETS } from '../js/fieldscenarios.js';
const [width = 1600, height = 900, seconds = 8, after = 0] = process.argv.slice(2, 6).map(Number);
const preset = process.argv[6] ?? 'sekigaharaLate';
if (!Object.hasOwn(FIELD_PRESETS, preset)) throw Error('未登録の場面 ' + preset);
const expected = FIELD_PRESETS[preset].units.flat().reduce((sum, u) => sum + u.n, 0);
if (![width, height].every(v => Number.isInteger(v) && v > 0) ||
    !Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(after) || after < 0) {
  throw Error('幅と高さは正の整数、計測時間は正の秒数、開始時刻は0以上の秒数で指定');
}
const browser = await puppeteer.launch({ headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  page.on('pageerror', e => console.error(e.message));
  await page.goto(`http://localhost:8001/sengoku-campaign/mock/?owari=1&lab=${encodeURIComponent(preset)}&mode=watch`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(async after => {
    const a = (await import('./js/war.js')).debug();
    return a?.lab?.contactAt > 0 && a.lab.sim.time >= after;
  }, { timeout: 240000 }, after);
  const result = await page.evaluate(async seconds => {
    const army = (await import('./js/war.js')).debug();
    const { renderer } = await import('./js/world.js');
    const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    const totals = {};
    let rendered = 0;
    for (const [obj, key, label] of [[army, 'step', 'step'], [army, 'render', 'soldiers'], [renderer, 'render', 'scene']]) {
      const original = obj[key]; totals[label] = 0;
      obj[key] = function (...args) { const t = performance.now(); try { return original.apply(this, args); } finally { totals[label] += performance.now() - t; if (label === 'scene') rendered++; } };
    }
    const frames = [];
    let last = await new Promise(requestAnimationFrame), start = last;
    const startGame = army.t;
    let lastGame = startGame, updates = 0, stalled = 0, lastAlpha = army.motion?.alpha;
    rendered = 0;
    for (const label of Object.keys(totals)) totals[label] = 0;
    while (last - start < seconds * 1000 && !army.over) {
      const now = await new Promise(requestAnimationFrame);
      frames.push(now - last); last = now;
      if (army.t !== lastGame) updates++;
      else if (army.motion?.alpha === 1 && lastAlpha === 1) stalled++;
      lastGame = army.t; lastAlpha = army.motion?.alpha;
    }
    frames.sort((a,b) => a-b);
    if (!frames.length) throw Error('指定時刻に戦闘が終了している');
    const round = x => +x.toFixed(2);
    return { gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
      soldiers: army.men.n, viewport: [innerWidth,innerHeight], pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      frames: frames.length, rendered, fps: round(1000*rendered/(last-start)),
      medianMs: round(frames[Math.floor(frames.length*.5)]), p95Ms: round(frames[Math.floor(frames.length*.95)]),
      startLab: round(startGame/4), endLab: round(army.t/4), gameSeconds: round(army.t-startGame),
      updates, stalled,
      over20ms: frames.filter(ms => ms > 20).length,
      cpuMs: Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,round(v/frames.length)])),
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  }, seconds);
  const session = await browser.target().createCDPSession();
  const { targetInfos } = await session.send('Target.getTargets');
  result.routeWorkers = targetInfos.filter(t => t.type === 'worker' && t.url.endsWith('/fieldrouteworker.js')).length;
  console.log(JSON.stringify(result));
  if (result.soldiers !== expected || result.gameSeconds <= 0) throw Error(preset + ' の兵数または時計の進行が不正');
} finally { await browser.close(); }
