// node tools/battle_clock_test.mjs
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=7:55&ratio=4';
  await page.goto(url.href, { timeout: 120000 });
  await page.waitForFunction(() => window.__ready);
  assert.equal(await page.$eval('#speed', el => el.value), '60');
  await page.click('#playBtn');
  const sample = await page.evaluate(async () => {
    const first = window.__sim().t, start = performance.now();
    await new Promise(resolve => setTimeout(resolve, 4500));
    return { sim: window.__sim().t-first, real: (performance.now()-start)/1000 };
  });
  assert.ok(Math.abs(sample.sim / sample.real - 60) < 4, JSON.stringify(sample));
  // 履歴から発砲の瞬間を開き、同じカードを表示したまま45秒/秒から60秒/秒へ戻ることを測る。
  url.search = '?t=13:02&ratio=4';
  await page.goto(url.href, { timeout: 120000 });
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => [...document.querySelectorAll('#log li')].find(li => li.textContent.includes('味方であっても撃つ')).click());
  await page.waitForFunction(() => !document.querySelector('#card').hidden && document.querySelector('#card h2').textContent === '味方であっても撃つ');
  const rates = await page.evaluate(async () => {
    document.querySelector('#playBtn').click();
    const until = performance.now() + 6000, samples = [];
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      samples.push([performance.now(), window.__sim().t, document.querySelector('#speed').selectedOptions[0].label]);
    }
    const firstSlow = samples.findIndex(s => s[2].includes('45秒'));
    const normal = samples.findIndex((s,i) => i > firstSlow && s[2].includes('1秒＝1分'));
    const nextChange = samples.findIndex((s,i) => i > normal && !s[2].includes('1秒＝1分'));
    return [samples.slice(firstSlow, normal), samples.slice(normal, nextChange < 0 ? samples.length : nextChange)].map(rows => {
      const first = rows[0], last = rows.at(-1);
      return first && { duration: (last[0]-first[0])/1000, rate: (last[1]-first[1])*1000/(last[0]-first[0]) };
    });
  });
  assert.ok(rates[0]?.duration > 2.5 && rates[0].duration <= 3.2 && Math.abs(rates[0].rate-45) < 3, JSON.stringify(rates));
  assert.ok(rates[1]?.duration > 0.4 && Math.abs(rates[1].rate-60)*rates[1].duration < 3, JSON.stringify(rates));
  console.log('標準速度での実測（合戦秒/実秒）', sample.sim/sample.real, rates);
  url.search = '?t=7:59&speed=480&ratio=4';
  await page.goto(url.href, { timeout: 120000 });
  assert.equal(await page.$('#slowEv'), null);
  assert.equal(await page.$eval('#speed', el => el.value), '480');
  await page.click('#playBtn');
  const waitLine = text => page.waitForFunction(text =>
    [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')].some(el => el.textContent.includes(text)),
    { timeout: 60000 }, text);
  await waitLine('物見でござる');
  await page.waitForFunction(() => window.__sim().t === 8*3600 + 6*60 - 2);
  const time = await page.evaluate(() => window.__sim().t);
  await waitLine('抜け駆けか');
  assert.ok(await page.evaluate(t => window.__sim().t === t && !window.__sim().fired.has('fukushima_clash'), time));
  assert.match(await page.$eval('#card h2', el => el.textContent), /抜け駆け/);
  await waitLine('宇喜多など押し潰せ');
  assert.ok(!await page.$eval('#talk', el => el.textContent.includes('抜け駆けか')));
  await page.click('#playBtn');
  const paused = await page.evaluate(() => window.__sim().t);
  await waitLine('一歩も退くな');
  assert.equal(await page.evaluate(() => window.__sim().t), paused);
  await page.click('#playBtn');
  await page.waitForFunction(t => window.__sim().t > t, {}, paused);
  assert.deepEqual(errors, []);
  console.log('井伊の台詞を読み終えてから福島が参戦し、手動停止・再開も有効。');
} finally {
  await browser.close();
}
