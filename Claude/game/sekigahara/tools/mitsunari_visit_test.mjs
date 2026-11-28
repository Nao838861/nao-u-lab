// node tools/mitsunari_visit_test.mjs [義弘の返答.png]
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
  url.search = '?t=11:36&ratio=4&speed=480&play=1';
  await page.goto(url.href, { timeout: 120000 });
  const waitLine = async text => page.waitForFunction(text =>
    [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')].some(el => el.textContent.includes(text)),
    { timeout: 60000 }, text).catch(async error => {
      const state = await page.evaluate(() => ({
        time: window.__sim().t, card: document.querySelector('#card h2')?.textContent,
        talk: document.querySelector('#talk').textContent, clock: document.querySelector('#clock').textContent,
        status: document.querySelector('#card [role="status"]')?.textContent, playing: document.querySelector('#playBtn').textContent,
      }));
      throw new Error(JSON.stringify({ text, state, errors }), { cause: error });
    });
  async function checkVisit() {
    const state = await page.evaluate(() => {
      const sim = window.__sim();
      return [document.querySelector('#card h2').textContent, sim.t, sim.fired.has('tsume')];
    });
    assert.deepEqual(state, ['三成みずから島津陣へ', 11 * 3600 + 37 * 60, false]);
  }
  await waitLine('島津の兵を、少しでも');
  await checkVisit();
  await waitLine('わしはこの陣を動かぬ');
  await checkVisit();
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.click('#card .card-actions button');
  await checkVisit();
  // 間に入った戦況（藤堂隊の潰走など）も通常の操作で読み進める。
  let title = '三成みずから島津陣へ';
  while (title !== '爪を噛む家康') {
    await page.waitForFunction(previous => !document.querySelector('#card').hidden &&
      document.querySelector('#card h2')?.textContent !== previous, { timeout: 60000 }, title);
    title = await page.$eval('#card h2', el => el.textContent);
    assert.ok(!await page.$eval('#talk', el => /義弘殿|この陣を動かぬ/.test(el.textContent)));
    assert.ok(await page.evaluate(() => window.__sim().t <= 12 * 3600));
    if (title !== '爪を噛む家康') await page.click('#card .card-actions button');
  }
  await waitLine('せがれめに謀られたか');
  assert.deepEqual(errors, []);
  console.log('三成の要請から義弘の返答まで11:37を保持し、早送り予約後も台詞を終えてから家康へ移る。');
} finally {
  await browser.close();
}
