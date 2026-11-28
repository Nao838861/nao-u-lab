// node tools/matsuo_camera_test.mjs [画像を保存する既存のフォルダ]
import assert from 'node:assert/strict';
import path from 'node:path';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1360, height: 900 });
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=11:59&ratio=4&speed=480&play=1';
  await page.goto(url.href, { timeout: 120000 });
  const snapshot = async name => {
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'sekigahara-' + name + '.png') });
  };
  const waitLine = text => page.waitForFunction(text =>
    [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')].some(el => el.textContent.includes(text)),
    { timeout: 60000 }, text);
  // 名札の奥行き順はカメラから馬印までの距離で決まる。
  const shot = () => page.evaluate(() => {
    function label(id) {
      const el = document.querySelector('.lbl[data-unit="' + id + '"]'), r = el.getBoundingClientRect();
      return { distance: 100000 - Number(el.style.zIndex), visible: !!r.width && r.right > 0 && r.left < innerWidth,
        x: r.x+r.width/2, y: r.bottom };
    }
    const sim = window.__sim(), k = sim.byId.kobayakawa;
    return { k: label('kobayakawa'), i: label('ieyasu'), o: label('otani'), t: sim.t,
      travel: Math.hypot(k.x-k.def0x(), k.z-k.def0z()) };
  });
  await waitLine('松尾山へ撃ちかけよ');
  await page.waitForFunction(() => Number(document.querySelector('.lbl[data-unit="ieyasu"]').style.zIndex) > 99300);
  const order = await shot();
  assert.ok(order.i.distance < order.k.distance, JSON.stringify(order));
  await snapshot('ieyasu-order');
  // 山上へ一瞬で飛ばず、遠くに見えた松尾山の馬印が何フレームもかけて手前に来る。
  const intermediate = await page.evaluate(async () => {
    const label = document.querySelector('.lbl[data-unit="kobayakawa"]');
    const distances = new Set(), until = performance.now() + 15000;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      const d = 100000 - Number(label.style.zIndex);
      if (!label.getBoundingClientRect().width) continue;
      if (d < 500) break;
      if (d < 2400) distances.add(Math.round(d / 100));
    }
    return distances.size;
  });
  assert.ok(intermediate >= 5, '複数の中間距離を経て松尾山に着く');
  await waitLine('内府殿がお怒りだ');
  const reverse = await shot();
  assert.ok(reverse.t > order.t && reverse.t < 12 * 3600 + 6 * 60, JSON.stringify(reverse));
  assert.equal(reverse.travel, 0);
  assert.ok(reverse.k.distance < 500 && reverse.i.distance > 1000 && reverse.i.visible, JSON.stringify(reverse));
  assert.ok(reverse.i.x > 266 && reverse.i.x < 1118 && reverse.i.y > 0 && reverse.i.y < 820, JSON.stringify(reverse));
  await snapshot('matsuo-reply');
  await page.click('#card .card-actions button');
  await waitLine('狙うは大谷の陣');
  const first = await shot();
  assert.ok(first.travel < 35, JSON.stringify(first));
  // カードを閉じても秀秋は話し続け、大谷が応じる間にも兵は下山する。
  const skipped = await page.evaluate(() => {
    const card = document.querySelector('#card');
    const line = document.querySelector('#talk .talk:not([hidden]):not(.gone)');
    card.querySelector('.card-actions button').click();
    return card.hidden && line.isConnected && line.getBoundingClientRect().width > 0 &&
      line.textContent.includes('狙うは大谷の陣');
  });
  assert.ok(skipped, '号令の吹き出しを残して解説がすぐ消える');
  await waitLine('やはり来たか、金吾');
  const slope = await shot();
  assert.ok(slope.t > first.t);
  await page.waitForFunction(() => {
    const k = window.__sim().byId.kobayakawa;
    return Math.hypot(k.x-k.def0x(), k.z-k.def0z()) > 420;
  }, { timeout: 90000 });
  const downhill = await shot();
  assert.ok(downhill.k.visible && downhill.o.visible, JSON.stringify(downhill));
  assert.ok(downhill.travel - slope.travel > 100 &&
    Math.hypot(downhill.o.x - slope.o.x, downhill.o.y - slope.o.y) < 2 &&
    Math.hypot(downhill.k.x - slope.k.x, downhill.k.y - slope.k.y) > 10,
    JSON.stringify({ slope, downhill }));
  await snapshot('matsuo-descent');
  await page.select('#speed', '60');
  await page.waitForFunction(() => {
    const s = window.__sim(), label = document.querySelector('.lbl[data-unit="otani"]');
    return s.fired.has('rule:otani_meet') && !s.fired.has('otani_push') &&
      label.getBoundingClientRect().width > 0 && 100000 - Number(label.style.zIndex) < 550;
  }, { timeout: 60000 });
  await snapshot('otani-meets-vanguard');
  await waitLine('とうに読んでおったわ');
  await page.waitForFunction(() => {
    const s = window.__sim(), { otani, kobayakawa } = s.byId;
    const engaged = otani.cohorts.some(g => g.n && g.phase === 'contact' &&
      s.cohorts[g.contactWith]?.company.unit === kobayakawa);
    const label = document.querySelector('.lbl[data-unit="otani"]');
    return engaged && label.getBoundingClientRect().width > 0 && 100000 - Number(label.style.zIndex) < 300;
  }, { timeout: 20000 });
  await snapshot('otani-counter');
  console.log(JSON.stringify({ order, reverse, first, downhill, counter: await shot() }));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
