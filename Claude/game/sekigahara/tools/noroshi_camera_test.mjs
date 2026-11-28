// node tools/noroshi_camera_test.mjs [画像を保存する既存フォルダ]
import assert from 'node:assert/strict';
import path from 'node:path';
import puppeteer from 'puppeteer';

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
    // カメラが到着するまで描画フレームを待つ。
    await page.waitForFunction(ids => ids.every(id => {
      const r = document.querySelector('.lbl[data-unit="'+id+'"]').getBoundingClientRect();
      return r.width && r.left > document.querySelector('#log').getBoundingClientRect().right &&
        r.right < document.querySelector('#panel').getBoundingClientRect().left &&
        r.top > document.querySelector('#card').getBoundingClientRect().bottom &&
        r.bottom < document.querySelector('#timeline').getBoundingClientRect().top;
    }), { timeout: 5200 }, ids).catch(async error => {
      console.log(name, await page.evaluate(ids => ids.map(id => {
        const el = document.querySelector('.lbl[data-unit="'+id+'"]');
        return [id, el.getBoundingClientRect().toJSON(), el.style.zIndex];
      }), ids));
      if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'noroshi-' + name + '.jpg') });
      throw error;
    });
    const result = await page.evaluate(([ids, line]) => {
      const visible = [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')];
      if (!visible.some(el => el.textContent.includes(line))) return null;
      return ids.map(id => {
        const el = document.querySelector('.lbl[data-unit="'+id+'"]'), r = el.getBoundingClientRect();
        return { d: 100000 - Number(el.style.zIndex), x: r.x, y: r.y };
      });
    }, [ids, line]);
    assert.ok(result, name);
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'noroshi-' + name + '.jpg') });
    return result;
  }
  const [order] = await shot('狼煙を上げよ', ['ishida'], 'ishida');
  const [ridge] = await shot('どちらに付けば', ['kobayakawa', 'wakisaka'], 'matsuo');
  const [reply] = await shot('前の吉川が動かぬ', ['mori', 'kikkawa'], 'nangu');
  const [envoy] = await shot('なぜ山を下りられぬ', ['mori', 'kikkawa'], 'bento');
  assert.ok(order.d < 650 && ridge.d > 1000, JSON.stringify({ order, ridge }));
  assert.equal(await page.$eval('#card h2', el => el.textContent), '宰相殿の空弁当');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ order, ridge, reply, envoy }));
} finally {
  await browser.close();
}
