// node test_exam_trial.mjs で、配布用の単体HTMLを再生成して確認する。
import './tools/preview_exam.mjs';
import assert from 'node:assert/strict';
import {chromium} from '../../node_modules/playwright/index.mjs';

const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.addInitScript(()=>{
    window.played=0;
    document.addEventListener('playing',()=>window.played++,true);
    const NativeAudio=Audio;
    window.Audio=class extends NativeAudio {
      constructor(src) {
        super(src);
        this.addEventListener('playing',()=>window.played++);
      }
    };
  });
  await page.clock.install();
  await page.goto(new URL('.shots/exam.html',import.meta.url).href);
  const key=k=>page.keyboard.press(k);
  const word=()=>page.locator('#word').getAttribute('data-w');
  await page.waitForSelector('#begin');
  assert.equal(await page.evaluate(()=>Object.keys(JSON.parse(document.getElementById('clips').textContent)).length),400);
  for(let i=0;i<4;i++) {
    await page.click('[data-kind="'+i+'"]');
    await key('Space');
    const letters=await page.locator('#word').textContent();
    assert.equal(letters,i ? '_'.repeat((await word()).length) : await word());
    if(i===2) {
      const before=await page.evaluate(()=>window.played);
      await key('Enter');
      await page.waitForFunction(n=>window.played>n,before);
    }
    await key('Escape');
  }
  await page.click('[data-kind="0"]');
  await page.fill('#minHits','36');
  await page.fill('#minAcc','90');
  await key('Space');
  await page.clock.fastForward(10000);
  assert.match(await page.locator('#tTxt').textContent(),/60秒/);
  let hits=0;
  while(hits<36) {
    const w=(await word()).toLowerCase();
    const s=w.slice(0,36-hits);
    if(!hits) {
      await page.keyboard.type(s[0]);
      const wrong=s[1]==='x'?'z':'x';
      await page.keyboard.type(wrong.repeat(4)+s.slice(1));
    } else await page.keyboard.type(s);
    hits+=s.length;
    await page.clock.fastForward(350);
  }
  await page.clock.fastForward(61000);
  await page.clock.fastForward(13000);
  await page.waitForSelector('#result .sheet');
  assert.equal(await page.locator('#result h1').textContent(),'合格！');
  assert.deepEqual(await page.locator('.figures b').allTextContents().then(a=>a.slice(0,3)),['36打','90%','4回']);
  assert.equal(await page.locator('.judge .yes').count(),1);
  await page.fill('#minHits','37');
  assert.equal(await page.locator('#verdict').textContent(),'未達成');
  await page.clock.fastForward(1000);
  await key('Space');
  assert.match(await page.locator('#pMode').textContent(),/37打/);
  await key('Escape');
  assert(await page.locator('#begin').isVisible());
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.deepEqual(errors,[]);
  console.log('4モード、英語音声、時間、合否の境界、条件変更、再挑戦、保存の分離 OK');
} finally {await browser.close();}
