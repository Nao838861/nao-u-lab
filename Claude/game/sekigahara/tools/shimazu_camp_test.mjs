// node tools/shimazu_camp_test.mjs [画面.png]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({ width: 1360, height: 900 });
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=12:57&ratio=4&speed=120&play=1';
  await page.goto(url.href, { timeout: 180000 });
  const title = '味方であっても撃つ';
  async function checkShot() {
    await page.waitForFunction(title => {
      const card = document.querySelector('#card'), sim = window.__sim?.();
      const event = sim?.log.find(e => e.id === 'shimazu_shoot');
      if (!event || card.hidden || card.querySelector('h2')?.textContent !== title ||
          !document.querySelector('#talk .talk:not([hidden]):not(.gone)')?.textContent.includes('味方であろうと')) return false;
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      return sim.byId.konishi.status !== 'rout' && !document.querySelector('#exit-guide').hidden && ['shimazu', 'konishi', event.pursuer].every(id => {
        const r = rect('.lbl[data-unit="' + id + '"]');
        return r.width && r.left >= rect('#log').right && r.right <= rect('#panel').left &&
          r.top >= card.getBoundingClientRect().bottom && r.bottom <= rect('#timeline').top;
      });
    }, { timeout: 150000 }, title);
  }
  await checkShot();
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.evaluate(title => [...document.querySelectorAll('#log li')].find(li => li.textContent.includes(title)).click(), title);
  await checkShot();
  assert.deepEqual(errors, []);
  console.log('義弘の号令中、通常再生・履歴再生とも島津、小西、追撃隊が画面内');
} finally {
  await browser.close();
}
