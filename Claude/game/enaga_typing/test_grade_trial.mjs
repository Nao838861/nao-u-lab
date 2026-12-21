// node test_grade_trial.mjs で単体HTMLを生成し、Chromeの独立した保存領域で試す。
import './tools/preview_grade_exam.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from '../../node_modules/playwright/index.mjs';
import {trials, pick, leftMs, result} from './tools/grade_trial/rules.mjs';

const words = JSON.parse(fs.readFileSync(new URL('data/words_elem.json',import.meta.url))).words;
let seed = 11;
const rand = () => (seed = seed*16807%2147483647)/2147483647;
const practiced = Object.fromEntries(words.slice(0,240).map(({w})=>[w.toLowerCase(),{m:{see:[1]}}]));
const weak = Object.fromEntries(words.slice(0,20).map(({w})=>[w.toLowerCase(),{m:{see:[0,0]}}]));
for (const e of trials) {
  for (let i=0; i<100; i++) {
    const {list, known} = pick(e,words,i%2 ? practiced : {},weak,rand);
    assert.equal(known,!!(i%2));
    assert.equal(list.length,e.questions);
    assert.equal(new Set(list).size,e.questions);
    assert.equal(list.reduce((n,w)=>n+w.w.length,0),e.letters);
    if (known) assert(list.every(w=>practiced[w.w.toLowerCase()]));
    const n = Math.round(e.questions*e.weakPercent/100);
    if (n) assert(list.slice(-n).every(w=>weak[w.w.toLowerCase()]));
    else assert(!list.some(w=>weak[w.w.toLowerCase()]));
  }
  const run = {exam:e, start:0, correct:e.letters, misses:1, done:e.questions};
  assert.equal(leftMs(run,0),e.seconds*1000-1000);
  assert.equal(result(run,e.seconds*1000-999).color,null);
  assert.equal(result(run,e.seconds*1000-1001).color,'gold');
  const estimate = (rate,acc) => e.letters*(1/rate+1/acc-1);
  console.log(e.level, '級', e.letters, '文字', [estimate(2.8,.833),estimate(2.4,.918),estimate(2.4,.95)].map(v=>v.toFixed(2)));
  assert(estimate(2.8,.833)>e.seconds);
  assert(estimate(2.4,.95)<e.seconds);
}
for (const [misses,color] of [[0,'rainbow'],[4,'gold'],[5,'silver'],[9,'silver'],[10,'bronze']])
  assert.equal(result({exam:trials[0],start:0,correct:83,done:18,misses},1000).color,color);

const browser = await chromium.launch({channel:'chrome'});
try {
  const p = await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
  p.setDefaultTimeout(3000);
  const url = new URL('.shots/grade-exam.html',import.meta.url).href;
  const text = s=>p.locator(s).textContent();
  const key = k=>p.keyboard.press(k);
  const tick = n=>p.clock.fastForward(n);
  const snap = name=>p.screenshot({path:'.shots/grade-'+name+'.png'});
  await p.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await p.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
  await p.goto(url);
  assert.equal(await p.locator('.choice').count(),5);
  await snap('home');
  const original = JSON.stringify({players:{Trial:{words:practiced}}});
  await p.evaluate(s=>localStorage.setItem('enaga_typing_v1',s),original);
  await p.reload();
  await p.selectOption('#player','Trial');
  assert.match(await text('#source'),/単語帳/);
  await key('Space');
  await tick(3000);
  assert.equal(await text('#seconds'),'45秒');
  const first = await text('#word');
  await key('!');
  assert.equal(await text('#seconds'),'44秒');
  await tick(44001);
  assert.equal(await text('#stamp'),'残り 83 文字');
  await key('Space');
  assert.equal(await text('#word'),first);
  await key('Escape');
  await p.selectOption('#player','');
  for (const [i,e] of trials.entries()) {
    await p.locator('.choice').nth(i).click();
    await key('Space');
    const seq=[];
    for (let w=0; w<e.questions; w++) {
      const word = await text('#word');
      seq.push(word);
      assert.match(await text('#left'),new RegExp((e.questions-w)+' 問'));
      if (w===e.questions-1) assert.match(await text('#left'),/ラスト/);
      if (w===0 && i===0) for (let m=0;m<7;m++) await key('!');
      if (w===15 && e.level===35) await snap('play');
      await p.keyboard.type(word.toLowerCase());
      await tick(820);
    }
    assert.equal(new Set(seq).size,e.questions);
    assert.equal(seq.join('').length,e.letters);
    assert.equal(await text('#headline'),'合格！');
    // 級を変えた後、前の衣装が輪郭からはみ出していないことを確かめる。
    const stray = await p.locator('#bird').evaluate(async (c,outfit)=>{
      const {portrait} = await import('badges.js');
      const ref = c.cloneNode();
      portrait(ref,outfit);
      const pixels = canvas=>canvas.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const actual=pixels(c), expected=pixels(ref);
      let count=0;
      for (let n=3;n<actual.length;n+=4) if (actual[n]>220 && !expected[n]) count++;
      return count;
    },e.outfit);
    assert(stray<10, e.level+'級に前の衣装が残っています '+stray);
    assert.equal(await text('#stamp'),i===0?'銀の認定証':'にじ色の認定証');
    if (i===0) await snap('pass');
    await key('Space');
    assert.equal(await text('#word'),seq[0]);
    await key('!');
    await tick(e.seconds*1000);
    assert.match(await text('#headline'),/あと/);
    if (i===4) await snap('fail');
    await p.locator('#fresh').click();
    assert.equal(await p.locator('#play').isVisible(),true);
    await key('Escape');
  }
  await p.reload();
  assert.match(await text('#options'),/前回/);
  assert.equal(await p.evaluate(()=>localStorage.getItem('enaga_typing_v1')),original);
  const log = await p.evaluate(()=>JSON.parse(localStorage.getItem('enaga_grade_trial_v001')));
  assert.equal(log['test:Trial'].history[47].length,1);
  for (const e of trials) assert.equal(log['test:'].history[e.level].length,2);
  await key('Space');
  for (let i=0;i<45;i++) await key('!');
  assert.equal(await p.locator('#results').isVisible(),true);
  assert.match(await text('#stats'),/45回/);
  assert.deepEqual(errors,[]);
  console.log('5級分の出題・減秒・合否・再試験・保存の分離を確認');
} finally { await browser.close(); }
