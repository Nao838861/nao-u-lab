// node tools/guard_talk_test.mjs [確認用画像.png]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1240, height: 1078 });
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=15:12&ratio=4&speed=480&play=1';
  await page.goto(url.href);
  async function checkSpeaker() {
    await page.waitForFunction(() => document.querySelector('#talk .guard-call:not([hidden])')?.textContent.includes('次は我ら'), { timeout: 60000 });
    await page.waitForFunction(() => {
      const tip = document.querySelector('.guard-call:not([hidden]) .guard-pointer > i');
      return tip?.getBoundingClientRect().width > 0;
    });
    const info = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const label = id => rect('.lbl[data-unit="' + id + '"]');
      const tip = rect('.guard-call:not([hidden]) .guard-pointer > i');
      const bubble = rect('.guard-call:not([hidden])');
      const lord = label('shimazu'), guard = label('sute9');
      const distance = r => Math.hypot(tip.x + tip.width/2 - (r.x + r.width/2), tip.y + tip.height/2 - r.bottom);
      return {
        guard: distance(guard), lord: distance(lord),
        coversLord: bubble.left < lord.right && bubble.right > lord.left && bubble.top < lord.bottom && bubble.bottom > lord.top,
        event: window.__sim().log.find(e => e.id === 'sute_again')?.speakerUnit,
      };
    });
    assert.equal(info.event, 'sute9');
    assert.ok(info.guard < 60 && info.guard < info.lord / 2, JSON.stringify(info));
    assert.equal(info.coversLord, false, JSON.stringify(info));
    console.log('九組目の名札から印まで', Math.round(info.guard), 'px ／ 義弘から', Math.round(info.lord), 'px');
  }
  await checkSpeaker();
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  // 履歴を開き直し、横長でも同じ隊に声が戻ることを検査する。
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluate(() => [...document.querySelectorAll('#log li')].find(el => el.textContent.includes('また一組')).click());
  await checkSpeaker();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
