// node tools/story_playback_test.mjs
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true, args: [
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({ width: 800, height: 500 });
  // 地図アニメと会話の実時間も同じだけ進め、どの札もスキップせずに通しで見る。
  await page.evaluateOnNewDocument(() => {
    const realNow = performance.now.bind(performance);
    let offset = 0, frames = [];
    performance.now = () => offset + realNow();
    window.requestAnimationFrame = callback => frames.push(callback);
    window.advanceFrame = () => {
      offset += 400;
      const batch = frames;
      frames = [];
      const now = performance.now();
      for (const callback of batch) callback(now);
    };
  });
  const url = new URL('../index.html?ratio=10', import.meta.url);
  await page.goto(url.href, { timeout: 120000 });
  await page.waitForFunction(() => window.__ready, { polling: 100, timeout: 120000 });
  const result = await page.evaluate(async () => {
    const sim = window.__sim(), k = sim.byId.kobayakawa;
    const seats = k.cohorts.map(g => [g.x,g.z]);
    const shown = [], late = [];
    let lastTitle, earlyCombat = false, earlyDescent = 0, descended = false;
    document.querySelector('#startBtn').click();
    for (let frame = 0; frame < 10000; frame++) {
      window.advanceFrame();
      if (frame % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      const card = document.querySelector('#card');
      const title = card.hidden ? null : card.querySelector('h2')?.textContent;
      if (title && title !== lastTitle) {
        const entry = sim.cardHistory.findLast(([,info]) => info.title === title);
        const event = sim.log[entry[0]];
        shown.push(event.id);
        if (sim.t !== event.t) late.push({ id:event.id, time:event.t, shown:sim.t });
      }
      lastTitle = title;
      if (!shown.includes('nukegake')) earlyCombat ||= !!sim.contacts.length || sim.units.some(u => u.killed > 0);
      if (!shown.includes('kobaya_betray')) {
        k.cohorts.forEach((g,i) => {
          earlyDescent = Math.max(earlyDescent, Math.hypot(g.x-seats[i][0],g.z-seats[i][1]));
        });
      } else if (Math.hypot(k.x-k.def0x(),k.z-k.def0z()) > 300) descended = true;
      if (earlyCombat || earlyDescent || (sim.over && !document.querySelector('#summary').hidden)) break;
    }
    const expected = sim.cardHistory.filter(([,info]) => !info.brief).map(([i]) => sim.log[i].id);
    return { shown, expected, late, earlyCombat, earlyDescent, descended,
      finished: sim.over && !document.querySelector('#summary').hidden };
  });
  assert.equal(result.earlyCombat, false, '井伊の先陣を映す前に交戦した');
  assert.equal(result.earlyDescent, 0, '寝返りを映す前に小早川の組が持ち場を離れた');
  assert.ok(result.descended, '号令を出した小早川の軍勢が実際に下山する');
  assert.ok(result.shown.includes('finale') && result.finished, '戦後の終幕を経て戦果一覧に着く');
  assert.deepEqual(result.late, [], '各カードの最初の画を出来事の発生時刻に合わせる');
  assert.deepEqual(result.shown, result.expected, 'すべての本編カードを順番通りに映す');
  assert.deepEqual(errors, []);
  console.log(`7時30分から終幕まで${result.shown.length}場面。井伊の先陣前の交戦なし、寝返り前の小早川の変位0 m。`);
} finally {
  await browser.close();
}
