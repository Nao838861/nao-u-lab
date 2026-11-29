// node tools/battle_clock_test.mjs
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=7:51&ratio=4';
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
  // 履歴から発砲を再生しても、最初の3秒とそれ以降のどちらでも戦況が進む。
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
      samples.push([performance.now(), window.__sim().t]);
    }
    return [samples.filter(s => s[0] < until-3000), samples.filter(s => s[0] >= until-3000)].map(rows => {
      const first = rows[0], last = rows.at(-1);
      return first && { duration: (last[0]-first[0])/1000, rate: (last[1]-first[1])*1000/(last[0]-first[0]) };
    });
  });
  for (const [i, sample] of rates.entries()) {
    assert.ok(sample?.duration > 2 && sample.rate > 0 && sample.rate <= [45,60][i]+2, JSON.stringify(rates));
  }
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
  const firstCue = await page.evaluate(() => performance.now());
  const time = await page.evaluate(() => window.__sim().t);
  await waitLine('抜け駆けか');
  const tightGap = await page.evaluate(start => performance.now()-start, firstCue);
  assert.ok(await page.evaluate(t => window.__sim().t > t && !window.__sim().fired.has('fukushima_clash'), time));
  assert.match(await page.$eval('#card h2', el => el.textContent), /抜け駆け/);
  await waitLine('宇喜多など押し潰せ');
  assert.ok(!await page.$eval('#talk', el => el.textContent.includes('抜け駆けか')));
  await page.click('#playBtn');
  const paused = await page.evaluate(() => window.__sim().t);
  await waitLine('一歩も退くな');
  assert.equal(await page.evaluate(() => window.__sim().t), paused);
  await page.click('#playBtn');
  await page.waitForFunction(t => window.__sim().t > t, {}, paused);
  // 同じ台詞を実時間で読み直すと、次の出来事まで余裕があり、元の表示尺を使う。
  url.search = '?t=8:00&speed=1&ratio=4';
  await page.goto(url.href, {timeout:120000});
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => [...document.querySelectorAll('#log li')].find(li => li.textContent.includes('井伊直政の抜け駆け')).click());
  await page.click('#playBtn');
  await waitLine('物見でござる');
  const start = await page.evaluate(() => performance.now());
  await waitLine('抜け駆けか');
  const fullGap = await page.evaluate(start => performance.now()-start, start);
  assert.ok(tightGap > fullGap*0.74 && tightGap < fullGap*0.94, JSON.stringify({tightGap,fullGap}));
  console.log('井伊の第一声から福島の応答まで（ミリ秒）', {tightGap,fullGap});
  assert.deepEqual(errors, []);
  console.log('井伊の台詞を読み終えてから福島が参戦し、手動停止・再開も有効。');
} finally {
  await browser.close();
}
