// 実ブラウザー（Chrome + Playwright）で キーを 打って、流れと 記録を 確かめる。
// 使い方: node test_flow.mjs （serve.py で 8767 番に 配信し、.shots/ に 画面を 保存する）
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = await import('file:///D:/AI/Nao_u_BOT/Claude/node_modules/playwright/index.mjs');

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '.shots'); fs.mkdirSync(shots, {recursive: true});
const server = spawn('python', [path.join(here, 'serve.py'), '8767'], {stdio: 'ignore'});
await new Promise(r => setTimeout(r, 1200));
let fails = 0;
const ok = (c, label) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${label}`); if (!c) fails++; };

const browser = await chromium.launch({channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage({viewport: {width: 1280, height: 720}});
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const audioReq = []; page.on('request', r => { if (r.url().includes('/audio/')) audioReq.push(r.url()); });
const base = 'http://127.0.0.1:8767/index.html?t=6';
await page.goto(base); await page.waitForTimeout(500);
const shot = n => page.screenshot({path: path.join(shots, n + '.png')});
const word = async () => { await page.waitForFunction(() => !window.__typing.G?.hold); return page.$eval('#word', e => e.dataset.w); };
const scene = () => page.evaluate(() => window.__typing.scene);

// 音声の 読み込み失敗や、次の単語への 切り替えで 端末の声に 変わらない。
const voices = await page.evaluate(async () => {
  const {say} = await import('./js/sound.js?v=heart');
  const realPlay = HTMLMediaElement.prototype.play;
  const realSpeak = speechSynthesis.speak;
  const played = [];
  let abortCat, deviceVoices = 0;
  speechSynthesis.speak = () => { deviceVoices++; };
  HTMLMediaElement.prototype.play = function () {
    const src = new URL(this.src).pathname;
    if (src.endsWith('/normal/fish.mp3') || src.endsWith('/slow/dog.mp3')) return Promise.reject(new DOMException('test', 'NotSupportedError'));
    if (src.endsWith('/normal/cat.mp3')) return new Promise((_, reject) => { abortCat = () => reject(new DOMException('test', 'AbortError')); });
    return realPlay.call(this).then(() => played.push({src, rate: this.playbackRate}));
  };
  try {
    await say('fish');
    await say('dog', true);
    const cat = say('cat'), hello = say('hello');
    abortCat();
    await Promise.all([cat, hello]);
    return {played, deviceVoices};
  } finally {
    HTMLMediaElement.prototype.play = realPlay;
    speechSynthesis.speak = realSpeak;
  }
});
ok(voices.played.length === 3 && voices.played[0].src.endsWith('/slow/fish.mp3') && voices.played[0].rate > 1 &&
  voices.played[1].src.endsWith('/normal/dog.mp3') && voices.played[1].rate < 1 &&
  voices.played[2].src.endsWith('/normal/hello.mp3') && voices.deviceVoices === 0, '音声が 読めないときは 同じ声の MP3、切り替えで 中断された音声は 再生しない');

// なまえなしでは 始まらない
await page.keyboard.press('Space'); await page.waitForTimeout(200);
ok(await scene() === 'title', 'なまえが ないと 始まらない');
await page.click('#goRanking');
ok(await scene() === 'ranking' && await page.locator('.rank-empty').isVisible(), '記録が なくても ランキングを 見られる');
await page.keyboard.press('Escape');
await page.fill('#nameIn', 'テスト'); await page.press('#nameIn', 'Enter'); await page.waitForTimeout(200);
await page.click('[data-mode="see"]');
await shot('01_title');
await page.keyboard.press('Space'); await page.waitForTimeout(300);
ok(await scene() === 'play', 'スペースで 開始');
ok((await page.$eval('#tTxt', e => e.textContent)).includes('6'), '打つまで 時間は 止まっている');

// 見て打つ：正しい キーで すすむ、ミスは その文字で 止まる
let w = await word();
await page.keyboard.press('Shift+Q'.includes(w[0]) ? 'z' : 'z');   // 始まる前の まちがいは 数えない
ok(await page.evaluate(() => window.__typing.G.run.miss) === 0, '始まる前の ミスは 数えない');
await page.keyboard.type(w[0].toLowerCase());
const wrong = 'qxjz'.split('').find(c => c !== (w[1] || '').toLowerCase());
await page.keyboard.press(wrong);
const st = await page.evaluate(() => ({miss: window.__typing.G.run.miss, pos: window.__typing.G.cur.pos}));
ok(st.miss === 1 && st.pos === 1, 'ミスは 1回 数えて その文字で 止まる');
await page.keyboard.type(w.slice(1).toUpperCase());   // 大文字でも よい
const shown = await page.$eval('#word', e => ({w: e.dataset.w, t: e.textContent, all: [...e.children].every(s => s.classList.contains('done'))}));
ok(shown.w === w && shown.t === w && shown.all, '最後の1文字まで 打った単語が 見える');
await page.waitForTimeout(400);
ok(await page.evaluate(() => window.__typing.G.words.length) === 1, '大文字と小文字を 区別しない／単語を 打ちおえると 次へ');
{ // 打ち終えた直後の キーは 次の単語の 1文字目に なる
  const x = await word(); await page.keyboard.type(x.toLowerCase());
  const n2 = await page.evaluate(() => window.__typing.G.next.w.toLowerCase()[0]);
  await page.keyboard.type(n2); await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.__typing.G.cur.pos) === 1, '見せている間の キーも 次の単語に 入る');
}
ok(audioReq.some(u => u.includes(`/audio/normal/${w.toLowerCase()}.mp3`)), '出題で 声を 読みこむ');
// 打ちつづける
for (let i = 0; i < 6; i++) { const x = await word(); const pos = await page.evaluate(() => window.__typing.G.cur.pos); await page.keyboard.type(x.slice(pos).toLowerCase(), {delay: 15}); }
await shot('02_play_see');
const sc = await page.evaluate(() => window.__typing.G.run.score);
ok(sc > 30, `スコアが ふえる（${sc}）`);
await page.waitForTimeout(6500);
ok(await scene() === 'result', '時間が きれると 結果');
await page.waitForTimeout(1400);
await shot('03_result');
const res = await page.$eval('#result', e => e.textContent);
ok(res.includes('上手に打てた') && res.includes('ミスした 1語'), '結果に 上手／ミスの 2列');
ok(res.includes('正確') && res.includes('苦手'), '結果に 正確さ・苦手なキー');
const saved = await page.evaluate(() => window.__typing.S.players['テスト']);
ok(saved.best['elem/see'].score === sc, 'ベストを 保存');
ok(saved.enaga === sc, 'シマエナガの 累計に 加える');
ok(Object.keys(saved.titles).length > 0, `しょうごうを とる（${Object.keys(saved.titles).join(',')}）`);
ok(res.includes('新しい称号'), '結果に 新しい称号');
ok(!Object.keys(saved.titles).some(id => /^(r_|th_)/.test(id)), 'スコアランクやテーマの旧称号は増えない');
const reward = page.locator('#newTitles .reward-detail');
const firstTitle = await reward.textContent();
if (Object.keys(saved.titles).length > 1) {
  await page.click('#rewardNext');
  ok(await reward.textContent() !== firstTitle, '同時に取った称号を切り替えて条件を確認できる');
}
await page.click('#rewardEquip');
ok(await page.evaluate(() => JSON.parse(localStorage.enaga_typing_v1).players['テスト'].equip) &&
  await page.getAttribute('#rewardEquip','aria-pressed') === 'true', '結果画面で称号をつけて保存できる');
await page.click('#rewardEquip');
await page.click('#rRanking');
ok(await scene() === 'ranking' && (await page.locator('#rankScores .rank-value').textContent()).includes(String(sc)), '結果から 今の スコアを ランキングで 見られる');
await page.click('#rankBack');
ok(await scene() === 'result' && (await page.locator('.rscore').textContent()).includes(String(sc)), 'ランキングから 結果に もどれる');
await page.keyboard.press('Space');
ok(await scene() === 'play', 'ランキングから 結果に もどったあとも Space で もう一回');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(await scene() === 'title', 'Esc で タイトル');

// 日本語だけ：英字を かくす、ミスで 正しい文字が 出る、2秒で ヒント
ok(await page.locator('[data-mode="jp"]').isDisabled(), '初めて遊ぶ人の日本語だけは未解放');
await page.evaluate(() => {
  const key = 'enaga_typing_v1', data = JSON.parse(localStorage.getItem(key));
  for (const mode of ['voice','jp']) data.players['テスト'].best['elem/' + mode] = {score:10,top:[]};
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload();
ok(await page.locator('[data-mode="jp"]').isEnabled(), '旧版ですでに遊んだモードを引き継ぐ');
await page.click('[data-mode="jp"]'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
w = await word();
const html0 = await page.$eval('#word', e => e.textContent);
ok(/^_+$/.test(html0) && html0.length === w.length, '日本語だけ：文字数ぶんの 下線');
ok(await page.$eval('#ja', e => !e.classList.contains('hidden')), '日本語だけ：意味を 出す');
await page.waitForTimeout(2300);
ok(!(await page.$eval('#word .cur', e => e.className)).includes('hint'), '1文字目の ヒントは 2秒では 出ない');
const before = await page.evaluate(() => (window.__said || []).length);
await page.keyboard.type(w[0].toLowerCase());
await page.keyboard.press(wrong === (w[1] || '').toLowerCase() ? 'q' : wrong);
ok((await page.$eval('#word .cur', e => e.className)).includes('shown') && (await page.$eval('#word .cur', e => e.textContent)) === w[1], 'ミスすると 正しい文字が 赤く 出る');
await page.keyboard.type(w[1].toLowerCase());
if (w.length > 2) { await page.waitForTimeout(2300); ok((await page.$eval('#word .cur', e => e.className)).includes('hint'), '2秒 打たないと ヒント'); }
await shot('04_play_jp');
await page.keyboard.type(w.slice(2).toLowerCase()); await page.waitForTimeout(150);
const said = await page.evaluate(b => (window.__said || []).slice(b), before);
ok(said.length === 1 && said[0] === w, `日本語だけ：出題では 鳴らさず、打ちおえたら 声で 答え合わせ（${said.join(',')}）`);
await page.keyboard.press('Escape'); await page.waitForTimeout(200);

// 声だけ：日本語を 出さない（同音語は 出す）
await page.click('[data-mode="voice"]'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
const vinfo = await page.evaluate(() => ({hom: !!window.__typing.G.cur.w.hom, hidden: document.querySelector('#ja').classList.contains('hidden')}));
ok(vinfo.hom ? !vinfo.hidden : vinfo.hidden, `声だけ：日本語は ${vinfo.hom ? '同音語なので 出す' : '出さない'}`);
// IME：「Process」キーで 注意を 出す
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Process', keyCode: 229, bubbles: true})));
ok(await page.$eval('#ime', e => e.classList.contains('on')), 'IME の ままだと「えいすう に してね」');
await shot('05_ime');
const k0 = await word(); await page.keyboard.type(k0[0].toLowerCase());
ok(!(await page.$eval('#ime', e => e.classList.contains('on'))), '英字が 来たら 注意を けす');
// 長押しの 連続入力は 数えない
const p0 = await page.evaluate(() => window.__typing.G.cur.pos);
await page.evaluate(k => window.dispatchEvent(new KeyboardEvent('keydown', {key: k, repeat: true, bubbles: true})), (await word())[p0]?.toLowerCase() || 'a');
ok(await page.evaluate(() => window.__typing.G.cur.pos) === p0, 'キーの 長押しは 数えない');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);

// たんご帳・しょうごう
await page.click('#goBook'); await page.waitForTimeout(300);
const bookHeadings = page.locator('.bookcols h3');
ok((await bookHeadings.allTextContents()).map(t => t.split(' ')[0]).join('/') === '上手/練習中/苦手', '単語帳：上手がいちばん左に並ぶ');
await shot('06_book');
await page.keyboard.press('Escape'); await page.click('#goTitles'); await page.waitForTimeout(300);
await shot('07_titles');
ok(await page.locator('#titles .newbadge').count() === Object.keys(saved.titles).length &&
  (await page.locator('.tscroll h3').first().textContent()).includes('新しく取った'), '新しい称号が一覧の先頭に出る');
const tcard = await page.$('[data-eq]'); await tcard.click(); await page.waitForTimeout(150);
const eq = await page.evaluate(() => window.__typing.S.players['テスト'].equip);
ok(!!eq, 'しょうごうを つける');
ok(await page.$eval('#titles', e => e.textContent.includes('？？？')), 'ひみつの しょうごうは ？？？');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(await page.$eval('#title .equip', e => !!e.querySelector('.en') && !!e.querySelector('.ja')), 'タイトルに つけた しょうごう（英語名と 日本語名）');
await page.reload(); await page.waitForTimeout(500);
ok(await page.$eval('#nameIn', e => e.value) === 'テスト', 'リロードしても なまえと 記録が のこる');
await shot('08_title_after');

// なまえが 入っていても、右の三角から べつの 記録を 選べる
const originalCount = await page.locator('#title .count b').textContent();
await page.evaluate(() => {
  const key = 'enaga_typing_v1', data = JSON.parse(localStorage.getItem(key));
  data.players['しん'] = {...data.players['テスト'], best: {'elem/see': {score: 150}}, words: {}, enaga: 321, equip: null};
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload();
const nameToggle = page.locator('#namePicker summary');
const otherPlayer = page.locator('#names').getByRole('button', {name: 'しん', exact: true});
await nameToggle.click();
ok(await otherPlayer.isVisible() && await page.locator('#names [aria-current="true"]').textContent() === 'テスト', '三角を 押すと 入力済みの なまえ以外も 出る');
await otherPlayer.click();
ok(await page.inputValue('#nameIn') === 'しん' && !(await otherPlayer.isVisible()), 'なまえを 選ぶと 一覧が 閉じる');
ok((await page.locator('#title .count').textContent()).includes('321') && (await page.locator('[data-mode="see"] i').textContent()).includes('150羽') &&
  (await page.locator('#stageProgress').textContent()).includes('まだ 0語') && await page.locator('#title .equip .ttl').count() === 0, '選んだ なまえの 羽数・ベスト・たんご帳・しょうごうに 切りかわる');
await page.reload();
await nameToggle.press('Space');
ok(await page.inputValue('#nameIn') === 'しん' && await scene() === 'title' && await otherPlayer.isVisible(), '選んだ なまえが 残り、キーボードでも 一覧を 開ける');
await page.keyboard.press('Escape');
ok(!(await otherPlayer.isVisible()), 'Esc で 一覧が 閉じる');
await nameToggle.click();
await page.locator('#names').getByRole('button', {name: 'テスト', exact: true}).click();
ok((await page.locator('#title .count b').textContent()) === originalCount, '元の なまえの 記録に 戻れる');

// 5人で記録を比べる。同じ点は同じ順位、未プレイは順位なし。
await page.evaluate(() => {
  const key = 'enaga_typing_v1', data = JSON.parse(localStorage.getItem(key)), sample = data.players['しん'];
  const known = {m: {see: [1, 1, 1]}}, weak = {m: {see: [0, 0]}};
  const earned = Object.fromEntries(window.__typing.TITLES.slice(0, 7).map(t => [t.id, 1]));
  data.players['あき'] = {...sample, best: {'elem/see': {score: 500}}, words: {apple: known}, titles: {...earned, r_see_S: Date.now(), th_animal_see: Date.now(), st_jh1_half: Date.now()}, equip: 'r_see_S', tSeen: {}, streakMax: 90, enaga: 1000};
  data.players['はる'] = {...sample, best: {'elem/see': {score: 500}, 'jh1/jp': {score: 700}}, words: {apple: known, book: known}, titles: earned, streakMax: 35, enaga: 800};
  const words = {mouse: known, cat: {m: {see: [1]}}, elephant: weak, pineapple: weak, orange: {m: {see: [1, 1, 1], jp: [0, 0]}}};
  data.players['ふゆ'] = {...sample, best: {'elem/see': {score: 450}, 'weak/jp': {score: 9999}}, words, streakMax: 55, enaga: 3000};
  data.players['ゲスト'] = {...sample, best: {}, words: {}, plays: 0, streakMax: 0, enaga: 0};
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload();
await page.click('[data-mode="see"]');
await nameToggle.click();
await page.locator('#names').getByRole('button', {name: 'あき', exact: true}).click();
ok((await page.locator('#goTitles').textContent()).includes('7 / 50') &&
  (await page.locator('.equip .en').textContent()).includes('Eagle'), '前の称号は装着を保ち、今の50個には数えない');
await page.click('#goTitles');
ok(await page.locator('#titles .newbadge').count() === 7, '前の称号はNEWに含めない');
await page.click('#tLegacy');
ok(await page.locator('#titles [data-eq]').count() === 3, 'ランク・テーマ・学年の半分で取った旧称号を保持');
await page.click('[data-eq="st_jh1_half"]');
await page.keyboard.press('Escape');
await page.reload();
ok((await page.locator('.equip .en').textContent()).includes('Junior One Star'), '前の称号をつけ直して保存できる');
await page.click('#goBook');
ok(await page.locator('[data-th="animal"] .theme-star.see').count() === 1, '以前のテーマ達成も単語帳に残る');
await page.keyboard.press('Escape');
await nameToggle.click();
await page.locator('#names').getByRole('button', {name: 'ふゆ', exact: true}).click();
await page.click('#goBook');
ok((await bookHeadings.allTextContents()).join('/') === '上手 1語/練習中 1語/苦手 3語' && await page.locator('[data-th="animal"]').textContent() === '動物', '単語帳の分類と読みやすいテーマ名');
const weakList = page.locator('.bookcols .bad .list');
ok(await weakList.evaluate(list => list.scrollWidth <= list.clientWidth && Array.from(list.children).every(row => {
  const word = row.querySelector('.w'), meaning = row.querySelector('.j'), marks = row.querySelectorAll('.marks i');
  return word.textContent && meaning.textContent && meaning.getBoundingClientRect().width >= 70 &&
    Array.from(marks).every(i => Math.abs(i.getBoundingClientRect().width - 18) < 1);
})), 'にがての 単語・意味・しるしが 横に おさまる');
await shot('08_book_order');
await page.keyboard.press('Escape');
await nameToggle.click();
await page.locator('#names').getByRole('button', {name: 'テスト', exact: true}).click();
await page.click('#goRanking');
const lists = page.locator('#ranking .rank-grid .rank-list');
const fitsGrid = () => page.locator('.rank-grid').evaluate(grid => {
  const cards = [...grid.children];
  const rect = grid.getBoundingClientRect();
  return cards.length === 6 && new Set(cards.map(c => c.offsetLeft)).size === 3 &&
    new Set(cards.map(c => c.offsetTop)).size === 2 && rect.bottom <= innerHeight && rect.right <= innerWidth &&
    [grid, ...cards, ...grid.querySelectorAll('.rank-list')].every(e => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth) &&
    [...grid.querySelectorAll('.rank-list')].every(e => e.children.length === 5);
});
ok(await lists.count() === 5 && await fitsGrid(), '5人分の記録と最初の1語の説明が3列×2段に収まる');
const leaders = await lists.evaluateAll(els => els.slice(1, 4).map(e => e.querySelector('.rank-player').textContent));
ok(leaders.join('/') === 'あき/はる/ふゆ', 'れんぞく・じょうずな 単語・羽の ごうけいを それぞれの 順位で 見られる');
const goodRank = page.getByRole('list', {name: '上手な単語', exact: true});
ok((await goodRank.getByRole('listitem').filter({hasText: 'ふゆ'}).locator('.rank-value').textContent()) === '1 語' &&
  await page.locator('.rank-goal').isVisible() && await page.getByRole('list', {name: '覚えた単語'}).count() === 0,
  '上手は単語帳と同じ数で、覚えた人がいないときは最初の1語の説明が出る');
const places = page.locator('#rankScores .rank-place');
ok((await places.allTextContents()).slice(0, 3).join('/') === '1位/1位/3位' && await page.locator('#rankScores .rank-self').count() === 1, '同点は 同じ順位で じぶんの 行も 分かる');
await shot('08_ranking');
const titleRank = page.getByRole('list', {name: '称号', exact: true});
ok((await titleRank.locator('.rank-place').allTextContents()).slice(0, 2).join('/') === '1位/1位' &&
  (await titleRank.locator('.rank-value').allTextContents()).slice(0, 2).join('/') === '7 こ/7 こ', '称号を取った数で順位がつく');
await page.selectOption('#rankStage', 'jh1');
await page.selectOption('#rankMode', 'jp');
ok((await page.locator('#rankScores li').first().textContent()).includes('700') &&
  (await places.allTextContents()).join('/') === '1位/―/―/―/―' && await page.locator('#rankScores .pending').count() === 4,
  '同じ ステージ・モードの ベストだけを 比べ、にがて れんしゅうを 混ぜない');
await page.keyboard.press('Escape');
ok(await scene() === 'title' && await page.locator('[data-stage="elem"].sel').isVisible() && await page.locator('[data-mode="see"].sel').isVisible(), 'ランキングで 選んだ 条件は タイトルの 設定を かえない');
await page.evaluate(() => {
  const key = 'enaga_typing_v1', data = JSON.parse(localStorage.getItem(key));
  data.players['あき'].words.apple.m.jp = [1, 1, 1];
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload();
await page.click('#goRanking');
const learnedRank = page.getByRole('list', {name: '覚えた単語', exact: true});
ok(await lists.count() === 6 && await fitsGrid() &&
  (await learnedRank.getByRole('listitem').first().textContent()).includes('あき') &&
  (await learnedRank.locator('.rank-value').first().textContent()) === '1 語', '1人でも覚えたら6項目すべての5人分の順位が1画面に収まる');
await shot('08_ranking_learned');
await page.keyboard.press('Escape');
await page.keyboard.press('Space');
ok(await scene() === 'play', 'ランキングから タイトルに もどったあとも Space で スタート');
await page.keyboard.press('Escape');

// 中学の ステージ：その ステージの 単語が 出る、たんご帳の テーマも かわる、記録は ステージごと
for (const [st, label] of [['jh1', '中1'], ['jh2', '中2'], ['jh3', '中3']]) {
  await page.click(`[data-stage="${st}"]`); await page.click('[data-mode="see"]'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const info = await page.evaluate(async st => { const d = await (await fetch(`data/words_${st}.json`)).json(); const w = window.__typing.G.cur.w.w; return {w, inStage: d.words.some(x => x.w === w)}; }, st);
  ok(info.inStage && (await page.$eval('#pMode', e => e.textContent)).includes(label), `${label}：${label}の 単語が 出る（${info.w}）`);
  for (let i = 0; i < 3; i++) { const x = await word(); const pos = await page.evaluate(() => window.__typing.G.cur.pos); await page.keyboard.type(x.slice(pos).toLowerCase(), {delay: 10}); }
  await page.waitForFunction(() => window.__typing.scene === 'result', null, {timeout: 15000});
  ok(await page.evaluate(st => !!window.__typing.S.players['テスト'].best[`${st}/see`], st), `${label}：記録が ステージごとに のこる`);
  if (st === 'jh2') await shot('09_play_jh2_result');
  await page.waitForTimeout(1000); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
}
await page.click('#goBook'); await page.waitForTimeout(300);
ok(await page.$eval('#book', e => e.textContent.includes('中3') && e.textContent.includes('過去分詞')), 'たんご帳：中3の テーマで 絞りこめる');
await shot('10_book_jh3');
await page.keyboard.press('Escape'); await page.click('#goTitles'); await page.waitForTimeout(300);
ok(await page.$eval('#titles', e => e.textContent.includes('Junior One Master') && !e.textContent.includes('Junior One Star')), '称号：各ステージの全単語を覚える目標だけが見える');
await page.keyboard.press('Escape'); await page.click('[data-stage="elem"]'); await page.waitForTimeout(100);

// 時間切れ：打ちかけの 単語は 最後まで 打てる（スコアは ふえない）
{
  await page.click('[data-mode="see"]'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  let x = await word();
  while (x.length < 3) { await page.keyboard.type(x.toLowerCase()); x = await word(); }
  await page.keyboard.type(x[0].toLowerCase());
  await page.waitForFunction(() => window.__typing.G?.over, null, {timeout: 9000});
  const sc0 = await page.evaluate(() => window.__typing.G.run.score);
  ok(await scene() === 'play' && (await page.$eval('#pWait', e => e.textContent)).includes('最後'), '時間切れ：打ちかけの 単語は つづけられる');
  await page.keyboard.type(x.slice(1).toLowerCase(), {delay: 20});
  await page.waitForFunction(() => window.__typing.scene === 'result', null, {timeout: 3000});
  ok(await page.$eval('#result', (e, x) => e.textContent.toLowerCase().includes(x.toLowerCase()), x), `時間切れ：打ちきった 単語（${x}）が 結果に 出る`);
  ok(await page.evaluate(sc0 => window.__typing.S.players['テスト'].best['elem/see'].top.some(t => t.score === sc0), sc0), '時間切れの あとの 打鍵は スコアに 足さない');
  await page.waitForTimeout(1000); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
}

// iPad の 横置きくらいでも はみ出さない
await page.setViewportSize({width: 1024, height: 768}); await page.waitForTimeout(200);
const k = await page.$eval('#frame', e => e.getBoundingClientRect().width);
ok(k <= 1024, `1024x768 で 枠が 画面に おさまる（${Math.round(k)}px）`);

ok(!errs.length, `エラーなし ${errs.join(' | ')}`);
await browser.close(); server.kill();
console.log(fails ? `\n${fails}件 失敗` : '\nぜんぶ ok');
process.exit(fails ? 1 : 0);
