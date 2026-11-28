// node tools/retreat_ending_test.mjs [義弘の最後の台詞.png]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage(), errors = [];
  page.setDefaultNavigationTimeout(120000);
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1360, height: 1120 });
  const url = new URL('../index.html', import.meta.url);
  url.search = '?t=15:23&ratio=4&play=1';
  await page.goto(url.href);
  const waitTitle = title => page.waitForFunction(title =>
    !document.querySelector('#card').hidden && document.querySelector('#card h2')?.textContent === title,
    { timeout: 180000 }, title);
  const next = () => page.click('#card .card-actions button');
  // 合戦の進み方により豊久の最期と義弘の離脱の前後関係は変わる。
  const readPastToyohisa = async target => {
    await page.waitForFunction(target => {
      const card = document.querySelector('#card');
      return !card.hidden && [target,'島津豊久、討死'].includes(card.querySelector('h2')?.textContent);
    }, { timeout: 60000 }, target);
    if (await page.$eval('#card h2', el => el.textContent === '島津豊久、討死')) await next();
    await waitTitle(target);
  };
  await readPastToyohisa('島津義弘、逃げ切る');
  const time = await page.evaluate(() => window.__sim().t);
  await next(); // 台詞が終わる前に送る
  await page.waitForFunction(() => document.querySelector('#talk .talk:not([hidden])')?.textContent.includes('帰るぞ……薩摩へ'));
  await page.waitForFunction(t => window.__sim().over || window.__sim().t > t, {}, time);
  const state = await page.evaluate(() => ({
    t: window.__sim().t, over: window.__sim().over,
    title: document.querySelector('#card h2').textContent,
    cardHidden: document.querySelector('#card').hidden,
    lord: document.querySelector('.lbl[data-unit="shimazu"]').getBoundingClientRect().width,
  }));
  assert.ok(state.over || state.t > time, '終幕に達するまで義弘の台詞の間も時計は進む');
  assert.equal(state.title, '島津義弘、逃げ切る');
  assert.ok(state.cardHidden && state.lord > 0);
  await page.waitForFunction(() => !document.querySelector('#retreat-detail').hidden &&
    document.querySelector('#retreat-detail figcaption').textContent === '島津義弘');
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await readPastToyohisa('前へ逃げた島津、その後');
  assert.ok(!await page.$eval('#talk', el => el.textContent.includes('帰るぞ……薩摩へ')));
  await next();
  await waitTitle('勝って兜の緒を締めよ');
  await page.waitForFunction(() => document.querySelector('#talk .talk:not([hidden])')?.textContent.includes('勝って兜の緒を締めよ'));
  assert.ok(!await page.$eval('#talk', el => el.textContent.includes('帰るぞ……薩摩へ')));
  assert.ok(await page.$eval('#retreat-detail', el => el.hidden));
  // 履歴から見直した場合も、送りを押さずに離脱の台詞を終えて次の場面に進む。
  await page.evaluate(() => [...document.querySelectorAll('#log li')].find(el => el.textContent.includes('島津義弘、逃げ切る')).click());
  await waitTitle('島津義弘、逃げ切る');
  await page.waitForFunction(() => document.querySelector('#talk .talk:not([hidden])')?.textContent.includes('帰るぞ……薩摩へ'));
  await readPastToyohisa('前へ逃げた島津、その後');
  assert.ok(!await page.$eval('#talk', el => el.textContent.includes('帰るぞ……薩摩へ')));
  assert.deepEqual(errors, []);
  console.log('義弘の台詞とカメラを終えてから島津の後日談、家康へ進む。履歴再生も通過。');
} finally {
  await browser.close();
}
