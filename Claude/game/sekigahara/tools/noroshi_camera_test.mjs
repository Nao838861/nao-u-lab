// node tools/noroshi_camera_test.mjs [画像を保存する既存フォルダ] [--skip-bento]
import assert from 'node:assert/strict';
import path from 'node:path';
import puppeteer from 'puppeteer';

const outputDir = process.argv.slice(2).find(arg => !arg.startsWith('--'));
const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({ width: 1360, height: 900 });
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=10:39&ratio=4&speed=60&play=1';
  await page.goto(url.href, { timeout: 120000 });
  async function shot(line, ids, name) {
    await page.waitForFunction(line => [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')]
      .some(el => el.textContent.includes(line)), { timeout: 90000 }, line);
    // 名札の位置が落ち着いたフレームで、戦場と台詞を一緒に検査する。
    const result = await page.evaluate(async ({ ids, line }) => {
      const labels = ids.map(id => document.querySelector('.lbl[data-unit="' + id + '"]'));
      const sample = el => {
        const r = el.getBoundingClientRect();
        return { d: 100000 - Number(el.style.zIndex), x: r.x, y: r.y,
          inside: r.width > 0 && r.left >= document.querySelector('#log').getBoundingClientRect().right &&
            r.right <= document.querySelector('#panel').getBoundingClientRect().left &&
            r.top >= document.querySelector('#card').getBoundingClientRect().bottom &&
            r.bottom <= document.querySelector('#timeline').getBoundingClientRect().top };
      };
      let previous = [];
      while ([...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')].some(el => el.textContent.includes(line))) {
        await new Promise(requestAnimationFrame);
        const shots = labels.map(sample);
        if (shots.every((s, i) => s.inside && previous[i]?.d === s.d &&
            Math.hypot(s.x - previous[i].x, s.y - previous[i].y) < 0.1)) return shots;
        previous = shots;
      }
      return null;
    }, { ids, line });
    assert.ok(result, name + 'の台詞の間に両端の名札が画面に収まる');
    if (outputDir) await page.screenshot({ path: path.join(outputDir, 'noroshi-' + name + '.jpg') });
    return result;
  }
  const [order] = await shot('狼煙を上げよ', ['ishida'], 'ishida');
  const [ridge] = await shot('どちらに付けば', ['kobayakawa', 'wakisaka'], 'matsuo');
  const [reply] = await shot('前の吉川が動かぬ', ['mori', 'kikkawa'], 'nangu');
  const [envoy] = await shot('なぜ山を下りられぬ', ['mori', 'kikkawa'], 'bento');
  assert.ok(order.d < 650 && ridge.d > 1000, JSON.stringify({ order, ridge }));
  assert.equal(await page.$eval('#card h2', el => el.textContent), '宰相殿の空弁当');
  assert.ok(Math.hypot(reply.x - envoy.x, reply.y - envoy.y) < 40, '使者が来ても南宮山の構図が続く');
  await shot('兵に弁当を食わせておる', ['mori', 'kikkawa'], 'answer');
  if (process.argv.includes('--skip-bento')) await page.click('#card .card-actions button');
  await shot('毛利の家を守るには', ['mori', 'kikkawa'], 'kikkawa');
  await page.waitForFunction(async () => {
    if (!document.querySelector('#card').hidden || document.querySelector('#talk .talk')) return false;
    const box = id => document.querySelector('.lbl[data-unit="' + id + '"]').getBoundingClientRect();
    const left = document.querySelector('#log').getBoundingClientRect().right;
    const right = document.querySelector('#panel').getBoundingClientRect().left;
    const bottom = document.querySelector('#timeline').getBoundingClientRect().top;
    const units = ['otani', 'ukita_hq', 'fukushima', 'konishi', 'shimazu', 'ishida', 'kuroda'].map(box);
    if (!units.every(r => r.width && r.left >= left && r.right <= right && r.top >= 0 && r.bottom <= bottom) ||
        !(units[0].x < units[4].x && units[4].x < units[5].x && units[5].x - units[0].x > (right-left)*0.55)) return false;
    // 旋回中に戦線が一瞬画面を横切っただけでは通さない。動かない笹尾山本陣で着地を測る。
    await new Promise(resolve => setTimeout(resolve, 250));
    const hq = box('ishida');
    return Math.hypot(hq.x - units[5].x, hq.y - units[5].y) < 0.2 && document.querySelector('#card').hidden;
  }, { timeout: 30000 });
  if (outputDir) await page.screenshot({ path: path.join(outputDir, 'noroshi-battlefield.jpg') });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ order, ridge, reply, envoy }));
} finally {
  await browser.close();
}
