// node tools/mitsunari_visit_test.mjs [義弘の返答.png] [--fast-skip]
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
  async function visitTime() {
    assert.equal(await page.$eval('#card h2', el => el.textContent), '三成みずから島津陣へ');
    assert.ok(!await page.$eval('#card [role="status"]', el => el.textContent.includes('一時停止')));
    return page.evaluate(() => window.__sim().t);
  }
  await waitLine('島津の兵を、少しでも');
  const request = await visitTime();
  if (process.argv.includes('--fast-skip')) {
    await page.click('#slowEv');
    await page.click('#card .card-actions button');
    assert.ok(await page.$eval('#card', el => el.hidden));
  }
  await waitLine('わしはこの陣を動かぬ');
  const reply = await visitTime();
  assert.ok(reply > request, '三成の要請から義弘の返答まで戦場の時計が進む');
  const screenshot = process.argv.slice(2).find(arg => !arg.startsWith('--'));
  if (screenshot) await page.screenshot({ path: screenshot });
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
  console.log('要請から返答まで戦場で', reply - request, '秒が経過し、会話を終えてから家康へ移った。');
} finally {
  await browser.close();
}
