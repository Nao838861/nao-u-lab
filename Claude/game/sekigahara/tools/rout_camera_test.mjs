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
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=13:02&speed=480&ratio=2&play=1';
  await page.goto(url.href, { timeout: 150000 });
  for (const scene of scenes) {
    await check(scene);
    if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], scene.id + '-rout.png') });
  }
  await check(scenes[1], '殿、なりませぬ');
  url.search = '?t=13:31&ratio=2';
  await page.goto(url.href, { timeout: 150000 });
  await page.waitForFunction(() => window.__ready, { timeout: 150000 });
  for (const scene of [...scenes].reverse()) {
    await page.evaluate(title => [...document.querySelectorAll('#log li')].find(li => li.textContent.includes(title)).click(), scene.title);
    await check(scene);
  }
  assert.deepEqual(errors, []);
  console.log('通常再生・履歴とも小西と宇喜多の交戦線と退路を俯瞰で表示。秀家と家臣の声は本隊に残る。');
} finally {
  await browser.close();
}
