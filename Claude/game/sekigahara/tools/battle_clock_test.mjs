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
  assert.equal(await page.$eval('#speed', el => el.value), '1');
  await page.click('#playBtn');
  const sample = await page.evaluate(async () => {
    const first = window.__sim().t, start = performance.now();
    await new Promise(resolve => setTimeout(resolve, 4500));
    return { sim: window.__sim().t-first, real: (performance.now()-start)/1000 };
  });
  assert.ok(Math.abs(sample.sim-sample.real) <= 2, JSON.stringify(sample));
  url.search = '?t=7:59&speed=480&ratio=4';
  await page.goto(url.href, { timeout: 120000 });
  assert.equal(await page.$('#slowEv'), null);
  assert.equal(await page.$eval('#speed', el => el.value), '480');
  await page.click('#playBtn');
  const waitLine = text => page.waitForFunction(text =>
    [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')].some(el => el.textContent.includes(text)),
    { timeout: 60000 }, text);
  await waitLine('物見でござる');
  await page.waitForFunction(() => window.__sim().fired.has('fukushima_clash'));
  const time = await page.evaluate(() => window.__sim().t);
  await waitLine('抜け駆けか');
  assert.ok(await page.evaluate(t => window.__sim().t > t, time));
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
  console.log('次の出来事が発生した後も会話と戦況は進み、手動停止・再開も有効。');
} finally {
  await browser.close();
}
