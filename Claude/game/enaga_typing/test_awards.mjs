// 公開版と同じ合格条件を、独立したブラウザーで確認する。
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EXAMS} from './js/grades.mjs';
import {chromium} from '../../node_modules/playwright/index.mjs';
const here=fileURLToPath(new URL('.',import.meta.url));
fs.mkdirSync(here+'.shots',{recursive:true});
const server=spawn('python',['serve.py','8769'],{cwd:here,stdio:'ignore'});
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(5000);
  const errs=[];
  page.on('pageerror',e=>errs.push(e.message));
  await page.goto('http://127.0.0.1:8769/index.html');
  await page.waitForSelector('#goAlbum');
  const shot=async name=>{await page.waitForTimeout(420);await page.screenshot({path:here+'.shots/'+name+'.png'});};
  const click=s=>page.click(s);
  const esc=()=>page.keyboard.press('Escape');
  const user=()=>page.evaluate(()=>window.__typing.S.players['ゆき']);
  const seed=async (n,seen=n?400:245)=>{
    await page.evaluate(({n,levels,seen})=>{
      const words=Object.fromEntries(window.__typing.words().slice(0,seen).map(w=>[w.w.toLowerCase(),{n:3,m:{see:[1,1,1]},wasWeak:{}}]));
      const certificates=Object.fromEntries(levels.slice(0,n).map(l=>[l,{correct:77,acc:98.7,date:'2026-12-20'}]));
      const p={words,certificates,plays:1,enaga:1800,best:{'elem/see':{score:350}},streakMax:36,titles:{},tSeen:{},days:{},dayModes:{},secret:{}};
      const data={players:{'ゆき':p},last:{name:'ゆき',stage:'elem',mode:'see'}};
      localStorage.setItem('enaga_typing_v1',JSON.stringify(data));
    },{n,seen,levels:EXAMS.map(e=>e.level)});
    await page.reload();
    await page.waitForSelector('#goAlbum');
  };
  const attempt=async (enough, start='#goExam', misses=0, seconds=45)=>{
    await click(start);
    await page.waitForSelector('#play');
    assert.equal(await page.evaluate(()=>window.__typing.G.duration),seconds);
    const count=await page.evaluate(()=>window.__typing.G.exam.questions);
    assert.equal(await page.locator('#examNumber').textContent(),String(count));
    assert.equal(await page.locator('#examSeconds').textContent(),seconds+'秒');
    for(let i=0;i<count;i++){
      await page.waitForFunction(()=>!window.__typing.G.hold);
      const word=(await page.locator('#word').getAttribute('data-w')).toLowerCase();
      if(i===0 && misses) await page.keyboard.type((word[0]==='q'?'x':'q').repeat(misses));
      if(i===1 && count===18) await shot('exam_play');
      if(i===count-1) assert.equal(await page.locator('#examLeft').textContent(),'ラスト 1 問');
      if(!enough && i===count-1){
        await page.keyboard.type(word.slice(0,-1));
        await page.evaluate(last=>{
          window.__typing.G.t0-=61000;
          window.dispatchEvent(new KeyboardEvent('keydown',{key:last}));
        },word.at(-1));
      } else await page.keyboard.type(word);
    }
    await page.waitForFunction(()=>window.__typing.scene!=='play');
  };
  await seed(0,239);
  assert.equal(await page.locator('#goExam').count(),0);
  assert.match(await page.innerText('#learning'),/239 \/ 240語/);
  await shot('before_qualification');
  // 通常スタートで未経験の1語を打ち、タイトルに戻ると試験が現れる。
  await page.evaluate(()=>{
    const original=Math.random;
    try { Math.random=()=>0; document.querySelector('#startBtn').click(); }
    finally { Math.random=original; }
  });
  const unseen=(await page.getAttribute('#word','data-w')).toLowerCase();
  assert(!(await user()).words[unseen]);
  await page.keyboard.type(unseen);
  await page.evaluate(()=>{window.__typing.G.t0-=61000;});
  await page.waitForSelector('#rTitle');
  assert.equal((await user()).readyFor,47);
  await click('#rTitle');
  assert.match(await page.innerText('#goExam'),/47級の試験を受ける/);
  await seed(0);await shot('award_title');
  await page.evaluate(()=>{
    const p=window.__typing.S.players['ゆき'];
    p.examHistory={47:Array.from({length:4},()=>({date:'2026-12-21',done:4,miss:8,acc:79,ms:60000,passed:false}))};
  });
  await click('#goExam');
  await page.keyboard.type('!');
  assert.equal(await page.locator('#examSeconds').textContent(),'44秒');
  await page.evaluate(()=>{window.__typing.G.t0-=43200;});
  await page.keyboard.type('!');
  await page.waitForSelector('.cheer');
  assert.equal(await page.locator('.col.bad .wl').count(),1);
  assert.match(await page.innerText('.cheer'),/＋1秒/);
  assert.equal((await user()).examFailures[47],5);
  await shot('exam_cheer');
  await page.reload();await page.waitForSelector('#goExam');
  assert.match(await page.innerText('#learning'),/応援 ＋1秒/);
  await click('#goExam');
  assert.equal(await page.evaluate(()=>window.__typing.G.duration),46);
  await esc();
  assert.equal((await user()).examFailures[47],5);
  await click('#goAlbum');await click('#examLog');
  assert.match(await page.innerText('.exam-history'),/4 \/ 6問/);
  await esc();await esc();
  await attempt(true,'#goExam',3,46);
  await page.waitForSelector('.paper.gold');
  assert.equal((await user()).examFailures[47],undefined);
  await esc();await click('#rTitle');
  await click('#goAlbum');await click('[data-cert="47"]');await click('#retryExam');
  assert.equal(await page.evaluate(()=>window.__typing.G.duration),45);
  await esc();
  await seed(0);
  await attempt(false);
  assert.equal(Object.keys((await user()).certificates).length,0);
  assert.equal((await user()).examHistory[47][0].done,17);
  assert((await page.locator('.r-grade').textContent()).includes('あと1問'));
  await page.waitForTimeout(950);await esc();
  await attempt(true);
  await page.waitForSelector('.paper');
  assert.equal((await user()).certificates[47].acc,100);
  assert(await page.locator('.paper.rainbow').isVisible());
  assert.equal((await user()).best['elem/see'].score,350);
  await shot('award_first');
  await click('#setAvatar');await esc();
  await click('#rRanking');
  assert.equal(await page.locator('#rankScores [data-outfit=ribbon]').count(),1);
  await esc();await click('#rTitle');await page.reload();await page.waitForSelector('#goAlbum');
  assert.equal((await user()).avatar,'ribbon');
  await click('#goAlbum');await click('#examLog');
  assert.equal(await page.locator('.attempt').count(),2);
  await shot('exam_history');await esc();
  await click('[data-cert="47"]');
  await attempt(true,'#retryExam',10);
  assert(await page.locator('.paper.rainbow').isVisible());
  assert.equal((await user()).certificates[47].acc,100);
  assert((await user()).examHistory[47][0].acc<90);
  await esc();await click('#rTitle');
  await click('#startBtn');
  await page.keyboard.type((await page.locator('#word').getAttribute('data-w')).toLowerCase());
  await page.waitForFunction(()=>!window.__typing.G.hold);
  await page.keyboard.type((await page.locator('#word').getAttribute('data-w')).toLowerCase());
  await shot('award_guest');
  await esc();
  await seed(4);
  await attempt(true,'#goExam',0,60);
  await page.waitForSelector('#bonusWord');
  const original=await user();
  assert(original.certificates[35]);
  await shot('award_bonus');
  await click('#bonusHint');
  const w=await page.locator('#bonusWord').textContent();
  await page.keyboard.type('z'+w.toLowerCase());
  await click('#bonusEnd');
  assert.deepEqual(await user(),original);
  await shot('award_silver');
  await esc();await click('#rTitle');
  assert(await page.locator('[data-mode=listen]').isEnabled());
  assert(await page.locator('[data-mode=voice]').isDisabled());
  await seed(17);
  await click('#goAlbum');
  assert.equal(await page.locator('.stamp.won').count(),17);
  await shot('award_album');
  await click('[data-cert="0"]');await click('#setAvatar');await shot('award_dan');
  await esc();await esc();
  assert.equal((await user()).avatar,'royal');
  await page.evaluate(levels=>{
    const key='enaga_typing_v1',d=JSON.parse(localStorage.getItem(key));
    d.players['ゆき'].words.apple.m.jp=[1,1,1];
    for(const [i,name] of ['あき','はる','なつ','ふゆ'].entries()){
      d.players[name]={...d.players['ゆき'],avatar:levels[i],enaga:500*(i+1),streakMax:10+i,best:{'elem/see':{score:100*i+70}}};
    }
    localStorage.setItem(key,JSON.stringify(d));
  },EXAMS.slice(0,4).map(e=>e.outfit));
  await page.reload();await click('#goRanking');
  assert.equal(await page.locator('#ranking .portrait').count(),30);
  assert(await page.locator('.rank-list').evaluateAll(els=>els.every(e=>e.scrollHeight<=e.clientHeight)));
  await shot('award_ranking');
  await page.selectOption('#rankMode','listen');
  assert.equal(await page.locator('#rankScores .portrait').count(),5);
  assert.deepEqual(errs,[]);
  console.log('初試験、不合格、再挑戦、試験後の体験、解放、認定証17種、保存、ランキング OK');
} finally { await browser.close(); server.kill(); }
