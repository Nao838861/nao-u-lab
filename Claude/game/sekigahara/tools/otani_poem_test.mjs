// node tools/otani_poem_test.mjs [--next]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.setViewport({ width: 1280, height: 900 });
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=13:10&speed=480&ratio=4&play=1';
  await page.goto(url.href, { timeout: 150000 });
  await page.waitForFunction(() => window.__ready, { timeout: 150000 });
  const result = await page.evaluate(async advance => {
    const stamps = [], times = [], lines = [];
    let paused = false;
    const start = performance.now();
    while (performance.now() - start < 60000) {
      const card = document.querySelector('#card'), title = card.querySelector('h2')?.textContent;
      const sim = window.__sim();
      if (title === '大谷吉継、自害') {
        const visible = [...document.querySelectorAll('#talk .talk:not([hidden]):not(.gone)')];
        for (const el of visible) {
          if (lines.includes(el.textContent)) continue;
          lines.push(el.textContent);
          stamps.push(performance.now());
          times.push(sim.t);
          if (advance && lines.length === 1) {
            card.querySelector('button').click();
            if (!card.hidden || !el.isConnected) throw Error('カードを閉じた時に台詞が途切れた');
          }
        }
        paused ||= document.querySelector('#playBtn').disabled;
      } else if (!card.hidden && lines.length) {
        stamps.push(performance.now());
        return { lines, times, paused, title, gaps: stamps.slice(1).map((t,i) => Math.round(t-stamps[i])),
          stale: document.querySelector('#talk').textContent.includes('御首') };
      }
      await new Promise(requestAnimationFrame);
    }
    throw Error('返歌から次のカードへ進まなかった');
  }, process.argv.includes('--next'));
  assert.equal(result.lines.length, 3);
  for (const [i, fragment] of ['名のために', '契りあらば', '殿の御首'].entries()) {
    assert.ok(result.lines[i].includes(fragment));
  }
  // 発話間の350msと、最後の読み残し・フェードも含めた実表示を測る。
  for (const [i, ms] of [6950,3494,3840].entries()) {
    assert.ok(Math.abs(result.gaps[i]-ms) < 1200, JSON.stringify(result));
  }
  assert.ok(result.times[2] > result.times[0], JSON.stringify(result));
  assert.equal(result.paused, false);
  assert.equal(result.title, '小西隊、崩れる');
  assert.equal(result.stale, false);
  assert.deepEqual(errors, []);
  console.log(result.gaps, result.times, result.title);
} finally {
  await browser.close();
}
