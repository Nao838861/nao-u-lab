// node tools/rout_camera_test.mjs [画像を保存する既存のフォルダ]
import assert from 'node:assert/strict';
import path from 'node:path';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({ width: 1440, height: 900 });
  const scenes = [
    { id: 'konishi', title: '小西隊、崩れる', line: '伊吹の山へ' },
    { id: 'ukita_hq', title: '宇喜多隊、総崩れ', line: '金吾めを斬る' },
  ];
  async function check(scene, line = scene.line) {
    await page.waitForFunction(({ id, title, line }) => {
      const card = document.querySelector('#card');
      if (card.hidden || card.querySelector('h2')?.textContent !== title) return false;
      const army = window.__sim().byId[id];
      const label = document.querySelector('.lbl[data-unit="' + id + '"]');
      const voice = [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')]
        .find(el => el.textContent.includes(line));
      if (!voice || !army.n || army.status !== 'rout' || army.routView) return false;
      const r = label.getBoundingClientRect(), v = voice.getBoundingClientRect();
      const x = r.left + r.width / 2;
      return r.width > 0 && 100000 - Number(label.style.zIndex) >= 500 &&
        !document.querySelector('#exit-guide').hidden &&
        (id !== 'ukita_hq' || window.__sim().byId.ukita.parts.every(p => !p.routView)) &&
        x > document.querySelector('#log').getBoundingClientRect().right &&
        x < document.querySelector('#panel').getBoundingClientRect().left &&
        x >= v.left - 35 && x <= v.right + 35;
    }, { timeout: 100000 }, { ...scene, line });
  }
  async function checkSasao() {
    await page.waitForFunction(() => {
      const card = document.querySelector('#card');
      if (card.hidden || card.querySelector('h2')?.textContent !== '孤立する笹尾山') return false;
      const sim = window.__sim(), event = sim.log.find(e => e.id === 'ishida_isolated');
      if (!event?.column || sim.byId[event.column].order.target !== 'ishida') return false;
      const labels = [...document.querySelectorAll('.lbl[data-unit]')].filter(el => el.getBoundingClientRect().width);
      const frontLabel = labels.find(el => sim.byId[el.dataset.unit]?.order.target === 'ishida');
      if (!frontLabel) return false;
      const hq = labels.find(el => el.dataset.unit === 'ishida')?.getBoundingClientRect();
      const front = frontLabel.getBoundingClientRect();
      const left = document.querySelector('#log').getBoundingClientRect().right;
      const right = document.querySelector('#panel').getBoundingClientRect().left;
      return [hq, front].every(r => r?.width && r.left > left && r.right < right &&
        r.top > card.getBoundingClientRect().bottom && r.bottom < document.querySelector('#timeline').getBoundingClientRect().top) &&
        hq.bottom + 50 < front.top;
    }, { timeout: 100000 });
  }
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=13:02&ratio=2&play=1';
  await page.goto(url.href, { timeout: 150000 });
  for (const scene of scenes) {
    await check(scene);
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], scene.id + '-rout.png') });
  }
  await check(scenes[1], '殿、なりませぬ');
  await checkSasao();
  const approach = await page.evaluate(() => {
    const s = window.__sim(), hq = s.byId.ishida;
    const unit = [...document.querySelectorAll('.lbl[data-unit]')].filter(el => el.getBoundingClientRect().width)
      .map(el => s.byId[el.dataset.unit]).find(u => u.order.target === hq.id);
    return { id: unit.id, range: Math.hypot(unit.x - hq.x, unit.z - hq.z) };
  });
  await page.waitForFunction(({ id, range }) => {
    const s = window.__sim(), u = s.byId[id], hq = s.byId.ishida;
    return range - Math.hypot(u.x - hq.x, u.z - hq.z) > 35 &&
      document.querySelector('#card h2')?.textContent === '孤立する笹尾山';
  }, { timeout: 10000 }, approach);
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'sasao-advance.png') });
  url.search = '?t=13:31&ratio=2';
  await page.goto(url.href, { timeout: 150000 });
  await page.waitForFunction(() => window.__ready, { timeout: 150000 });
  await page.evaluate(() => [...document.querySelectorAll('#log li')].find(li => li.textContent.includes('孤立する笹尾山')).click());
  await checkSasao();
  for (const scene of [...scenes].reverse()) {
    await page.evaluate(title => [...document.querySelectorAll('#log li')].find(li => li.textContent.includes(title)).click(), scene.title);
    await check(scene);
    if (scene.id === 'ukita_hq') {
      // 履歴で時計が止まっていても、台詞を読み終えれば次のカードを待たず転進を映す。
      await page.waitForFunction(() => {
        const s = window.__sim(), column = s.flags.sasaoAdvance?.id;
        const visible = [...document.querySelectorAll('.lbl[data-unit]')].filter(el => el.getBoundingClientRect().width);
        const ids = new Set(visible.map(el => el.dataset.unit));
        return document.querySelector('#card').hidden && ids.size === 2 && ids.has('ishida') && ids.has(column);
      }, { timeout: 35000 });
    }
  }
  assert.deepEqual(errors, []);
  console.log('通常再生・履歴とも小西と宇喜多の退路を表示。笹尾山では手前の東軍と奥の石田本陣が同じ画角に入る。');
} finally {
  await browser.close();
}
