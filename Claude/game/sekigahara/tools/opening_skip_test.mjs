import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = new URL('../index.html', import.meta.url);
  const title = () => page.$eval('#card:not([hidden]) h2', el => el.textContent);
  for (const [width, count] of [[1280, 4], [580, 3]]) {
    await page.setViewport({ width, height: 850 });
    await page.goto(url.href, { timeout: 120000 });
    await page.waitForFunction(() => window.__ready);
    await page.click('#startBtn');
    const button = await page.waitForSelector('#card .skip', { visible: true });
    const rect = await button.boundingBox();
    const titles = ['天下分け目', '関ヶ原、夜明け', 'なぜ関ヶ原なのか', '来ない3万8千', '霧が晴れはじめる'];
    for (let i = 0; i < count; i++) {
      assert.equal(await title(), titles[i]);
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
      assert.equal(await title(), titles[i + 1]);
    }
    if (count === 4) {
      const log = await page.evaluate(() => window.__sim().log.map(e => e.id));
      assert.deepEqual(log.slice(0, 6), ['intro', 'intro_night', 'fuwa', 'hidetada', 'otsu', 'fog']);
      await page.waitForFunction(() => window.__sim().t > (7*60+56)*60+2);
    } else {
      // 4枚目を普通に見た場合は、大津城も従来どおり上映する。
      await page.waitForFunction(() => document.querySelector('#card h2').textContent === 'もう一つの戦場、大津城',
        { timeout: 60000 });
    }
  }
  assert.deepEqual(errors, []);
  console.log('同じ位置で4回押すと本編が始まり、途中でスキップをやめると大津城も表示される。');
} finally {
  await browser.close();
}
