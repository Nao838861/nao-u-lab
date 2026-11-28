// node tools/guard_talk_test.mjs [九組目.png] [盛淳.png]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(120000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1240, height: 1078 });
  const url = new URL('../index.html', import.meta.url);
  async function checkSpeaker(scene) {
    await page.waitForFunction(line => document.querySelector('#talk .guard-call:not([hidden])')?.textContent.includes(line), { timeout: 60000 }, scene.line);
    await page.waitForFunction(() => {
      const tip = document.querySelector('.guard-call:not([hidden]) .guard-pointer > i');
      return tip?.getBoundingClientRect().width > 0;
    });
    const info = await page.evaluate(({ unit, cue }) => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const label = id => rect('.lbl[data-unit="' + id + '"]');
      const tip = rect('.guard-call:not([hidden]) .guard-pointer > i');
      const bubble = rect('.guard-call:not([hidden])');
      const lord = label('shimazu'), guard = label(unit);
      const sim = window.__sim(), main = sim.byId.shimazu;
      const chasers = Object.keys(sim.flags.chasing).filter(id => sim.flags.chasing[id]);
      const range = id => Math.hypot(sim.byId[id].x - main.x, sim.byId[id].z - main.z);
      const lead = chasers.sort((a,b) => range(a) - range(b))[0];
      const front = sim.flags.rearStand ? 'shimazu' : 'toyohisa';
      const inField = id => {
        const r = label(id), x = r.x + r.width/2, y = r.bottom;
        return r.width > 0 && x > rect('#log').right && x < rect('#panel').left &&
          y > rect('#card').bottom && y < rect('#timeline').top;
      };
      const distance = r => Math.hypot(tip.x + tip.width/2 - (r.x + r.width/2), tip.y + tip.height/2 - r.bottom);
      return {
        lead, leadRect: label(lead).toJSON(), bounds: [rect('#log').right,rect('#panel').left,rect('#card').bottom,rect('#timeline').top],
        guard: distance(guard), lord: distance(lord), frontInField: inField(front), chaserInField: inField(lead),
        coversLord: bubble.left < lord.right && bubble.right > lord.left && bubble.top < lord.bottom && bubble.bottom > lord.top,
        event: window.__sim().log.find(e => e.id === cue)?.speakerUnit,
        name: document.querySelector('.lbl[data-unit="' + unit + '"] b').textContent,
        visible: guard.width > 0 && lord.width > 0,
        otherLabelAtTip: [...document.querySelectorAll('.lbl')].some(label => {
          const r = label.getBoundingClientRect();
          return label.dataset.unit !== unit && r.left < tip.right && r.right > tip.left && r.top < tip.bottom && r.bottom > tip.top;
        }),
      };
    }, scene);
    assert.equal(info.event, scene.unit);
    assert.equal(info.name, scene.name);
    assert.ok(info.visible && info.frontInField && info.chaserInField, JSON.stringify(info));
    assert.equal(info.otherLabelAtTip, false, JSON.stringify(info));
    assert.ok(info.guard < 60 && info.guard < info.lord / 2, JSON.stringify(info));
    assert.equal(info.coversLord, false, JSON.stringify(info));
    console.log(scene.name, 'の名札から印まで', Math.round(info.guard), 'px ／ 義弘から', Math.round(info.lord), 'px');
  }
  for (const scene of [
    { start: '15:12', cue: 'sute_again', unit: 'sute9', line: '次は我ら', name: '島津 捨て奸', title: 'また一組' },
    { start: '15:17', cue: 'chojuin', unit: 'sute11', line: '我こそは島津兵庫頭', name: '長寿院盛淳', title: '長寿院盛淳、身代わりに' },
  ]) {
    await page.setViewport({ width: 1240, height: 1078 });
    url.search = '?t=' + scene.start + '&ratio=4&speed=480&play=1';
    await page.goto(url.href);
    await checkSpeaker(scene);
    const screenshot = scene.cue === 'chojuin' ? process.argv[3] : process.argv[2];
    if (screenshot) await page.screenshot({ path: screenshot });
    await page.setViewport({ width: 1440, height: 900 });
    await page.evaluate(title => [...document.querySelectorAll('#log li')].find(el => el.textContent.includes(title)).click(), scene.title);
    // 発話中も時計が進むので、履歴では開戦時から発話の刻みまで再計算する。
    await page.waitForFunction(title => {
      const card = document.querySelector('#card');
      return !card.hidden && card.querySelector('h2')?.textContent.includes(title);
    }, { timeout: 180000 }, scene.title);
    await checkSpeaker(scene);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
