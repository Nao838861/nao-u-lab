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
  const url = new URL('../index.html?skirmish=1&ratio=10&if=open=fukushima', import.meta.url);
  await page.goto(url.href, { timeout: 120000 });
  await page.waitForFunction(() => window.__ready, { polling: 100, timeout: 120000 });
  assert.equal(await page.$('#ratio, .sk-entry, #skirmish, #ifs select'), null);
  assert.ok(await page.$eval('#variants', el => el.hidden));
  const result = await page.evaluate(async () => {
    const sim = window.__sim(), k = sim.byId.kobayakawa;
    const seats = k.cohorts.map(g => [g.x,g.z]);
    const shown = [], late = [];
    let lastTitle, earlyCombat = false, earlyDescent = 0, descended = false;
    let previousTick, movingAt = 0;
    const openingHolds = {}, openingRuns = {};
    let openedAt, openedTick;
    document.querySelector('#startBtn').click();
    for (let frame = 0; frame < 10000; frame++) {
      window.advanceFrame();
      if (frame % 8 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      if (document.querySelector('#summary').hidden && !document.querySelector('#variants').hidden) {
        throw Error('戦果一覧に着く前に分岐設定が開いた');
      }
      const card = document.querySelector('#card');
      const title = card.hidden ? null : card.querySelector('h2')?.textContent;
      if (title && title !== lastTitle) {
        const entry = sim.cardHistory.findLast(([,info]) => info.title === title);
        const event = sim.log[entry[0]];
        shown.push(event.id);
        if (sim.t !== event.t) late.push({ id:event.id, time:event.t, shown:sim.t });
      }
      const now = performance.now();
      if (title !== lastTitle || sim.t !== previousTick) movingAt = now;
      if (title && sim.t >= 8*3600 && sim.t < 9*3600) {
        const id = shown.at(-1);
        openingHolds[id] = Math.max(openingHolds[id] ?? 0, (now-movingAt)/1000);
        if (title !== lastTitle) { openedAt = now; openedTick = sim.t; }
        if (now > openedAt) openingRuns[id] = Math.round((sim.t-openedTick)*1000/(now-openedAt));
      }
      previousTick = sim.t;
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
    return { shown, expected, late, earlyCombat, earlyDescent, descended, openingHolds, openingRuns,
      finished: sim.over && !document.querySelector('#summary').hidden };
  });
  console.log('開戦後1時間の場面ごとの最長連続停止（実秒）', result.openingHolds);
  console.log('各場面の平均進行速度（合戦秒/実秒）', result.openingRuns);
  assert.ok(Math.abs(result.openingRuns.ishida_fence - 60) < 4, '次の出来事まで余裕があれば会話中も等速');
  for (const id of ['nukegake','fukushima_clash','ishida_attack','otani_front','ishida_fence']) {
    // 井伊の第一声はカードの約0.9秒後に出る。ほかの場面では会話の途中も進み続ける。
    assert.ok(result.openingHolds[id] < (id === 'nukegake' ? 2 : 1), id+'の会話中に時計が止まった');
  }
  assert.equal(result.earlyCombat, false, '井伊の先陣を映す前に交戦した');
  assert.equal(result.earlyDescent, 0, '寝返りを映す前に小早川の組が持ち場を離れた');
  assert.ok(result.descended, '号令を出した小早川の軍勢が実際に下山する');
  assert.ok(result.shown.includes('finale') && result.finished, '戦後の終幕を経て戦果一覧に着く');
  assert.deepEqual(result.late, [], '各カードの最初の画を出来事の発生時刻に合わせる');
  assert.deepEqual(result.shown, result.expected, 'すべての本編カードを順番通りに映す');
  assert.ok(result.shown.includes('nukegake') && !result.shown.includes('fukushima_first'));
  await page.setViewport({width:390,height:844});
  const open = await page.evaluate(() => {
    document.querySelector('.sm-again').click();
    window.advanceFrame();
    return document.querySelector('#panelToggle').getAttribute('aria-expanded') === 'true' &&
      document.activeElement.matches('#variants select') && !document.querySelector('#variants').hidden;
  });
  assert.ok(open, 'スマートフォンの戦果一覧から分岐を選べる');
  url.search = '?if=open=fukushima&t=8:02';
  await page.goto(url.href, {timeout:120000});
  await page.waitForFunction(() => window.__ready, {polling:100,timeout:120000});
  assert.ok(await page.evaluate(() => !document.querySelector('#variants').hidden &&
    document.querySelector('[data-opt="open"]').value === 'fukushima' &&
    window.__sim().log.some(e => e.id === 'fukushima_first')), 'クリア後は再訪しても分岐で再生できる');
  assert.deepEqual(errors, []);
  console.log(`7時30分から終幕まで${result.shown.length}場面。井伊の先陣前の交戦なし、寝返り前の小早川の変位0 m。`);
} finally {
  await browser.close();
}
