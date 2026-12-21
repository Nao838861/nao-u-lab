import {drawEnaga,snowyBranch,blinkNow,LINE,rr} from 'enaga.js';
import {drawBadgeBird} from 'badges.js';
import {snd,sfx,say,preload,ac} from 'sound.js';
import {DURATION,newRun,hit,miss,inBonus,xpNeed} from 'score.mjs';
import {MODES,showJa,HINT_MS,HINT_FIRST_MS} from 'modes.mjs';
import {makePicker,statusOf} from 'wordbook.mjs';
import {guestBird} from 'grades.mjs';
const passes = (run,rule) => run.correct >= rule.correct && run.correct * 100 >= (run.correct + run.miss) * rule.percent;

const $=sel=>document.querySelector(sel);
const words=JSON.parse($('#vocabulary').textContent);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const modes=['47〜35級','32〜20級','17級〜初段','初段のあと'];
const presets=[{correct:30,percent:90},{correct:30,percent:95},{correct:60,percent:95}];
const outfits=['ribbon','phones','silver','scholar'];
const custom={correct:45,percent:92};
const rules=[...presets,custom];
const trials=[];
let G=null, modeIndex=0, selected=0, lastEnd=0;
const P=()=>({words:{}});
const percent=r=>r.correct+r.miss ? (Math.floor(1000*r.correct/(r.correct+r.miss))/10)+'%' : '―';
const line=r=>`${r.correct}打・${r.percent}%`;
const code=i=>['A','B','C','自由'][i];
const readout=()=>`<span>正しく <b>${rules[selected].correct}打</b> 以上</span><span>正確さ <b>${rules[selected].percent}%</b> 以上</span>`;

function drawForest() {} // タイトルの鳥はモードに合わせて固定する
function controls() {
  return `<div class="custom">
    <span>自由に設定</span>
    <label>正しく <input type="number" id="minHits" min="1" max="999" step="1" value="${custom.correct}"> 打</label>
    <label>正確さ <input type="number" id="minAcc" min="1" max="100" step="1" value="${custom.percent}"> %</label>
    <strong id="verdict"></strong></div>`;
}
function bindControls(refresh) {
  for(const [id,key] of [['#minHits','correct'],['#minAcc','percent']]){
    const input=$(id);
    input.oninput=()=>{
      if(input.validity.valid && input.value!=='') custom[key]=Number(input.value);
      refresh();
    };
    input.onchange=()=>{input.value=custom[key]; refresh();};
    input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
  }
}
function selectMode() {
  document.querySelectorAll('[data-kind]').forEach((b,i)=>b.setAttribute('aria-pressed',i===modeIndex));
}
function selectRule() {
  document.querySelectorAll('[data-pass]').forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));
  $('#goal').innerHTML=readout();
}
function renderTitle() {
  go('title');
  $('#result').innerHTML='';
  $('#title').innerHTML=`<main class="sheet">
    <header><div><small>シマエナガの英語タイピング　／　小学校 400語</small>
      <h1>おためし試験</h1></div><div class="clock">60秒 <span>最初の正しい1打でスタート</span></div></header>
    <h2>モードを選ぶ</h2>
    <div class="trial-modes">${MODES.map((m,i)=>`<button data-kind="${i}">
      <canvas width="176" height="176" aria-hidden="true"></canvas><span><small>${modes[i]}</small><b>${m.name}</b></span>
      <em>${m.desc}</em></button>`).join('')}</div>
    <div class="trial-row"><div>
      <h2>合格ラインを選ぶ</h2>
      <div class="choices">${presets.map((r,i)=>`<button data-pass="${i}"><i>${code(i)}</i>${line(r)}</button>`).join('')}
       <button data-pass="3">自由に設定</button></div>
      ${controls()}
      <p>試験のあとに、同じ結果で他の合格ラインも比べられます。</p>
    </div><div class="launch"><div id="goal"></div>
      <button class="btn primary" id="begin">試験スタート <span class="kbd">Space</span></button>
    </div></div>
    <footer><button id="soundCheck" class="btn small">▷　英語の声を聞く</button>
    <label>音量 <input id="volume" type="range" min=".1" max="1" step=".1" value="${snd.voiceVol}"></label>
    <span>おためし用です。本編の記録は変わりません。</span></footer>
  </main>`;
  document.querySelectorAll('[data-kind]').forEach((b,i)=>{
    drawBadgeBird(b.querySelector('canvas').getContext('2d'),80,101,50,outfits[i]);
    b.onclick=()=>{modeIndex=i; selectMode();};
  });
  document.querySelectorAll('[data-pass]').forEach((b,i)=>b.onclick=()=>{selected=i;selectRule();});
  selectMode();selectRule();
  bindControls(()=>{selected=3;selectRule();});
  $('#begin').onclick=start;
  $('#soundCheck').onclick=()=>say('hello');
  $('#volume').oninput=e=>{snd.voiceVol=+e.target.value; snd.sfxVol=snd.voiceVol*.8;};
}
function start() {
  document.activeElement?.blur();
  $('#title').innerHTML='';
  $('#result').innerHTML='';
  ac();
  const mode=MODES[modeIndex];
  G={mode,run:newRun(),started:false,t0:0,over:false,words:[],queue:[],cur:null,duration:DURATION,
    pick:makePicker(words,{modeId:mode.id}),birds:[],lastKey:performance.now()};
  branches=[];front=newBranch();sparks=[];pops=[];levelFlash=-1000;
  $('#word').classList.remove('clear');
  $('#pWho').textContent='おためし試験';
  $('#pMode').textContent=mode.name+'　／　'+line(rules[selected])+' で合格';
  $('#ime').classList.remove('on');
  $('#pReplay').style.visibility=mode.voice?'visible':'hidden';
  go('play');nextWord();updHud();
  $('#pWait').textContent='正しく打つと60秒スタート';
  updateStatus();
}
const summary=document.createElement('div');
summary.className='live';
$('#play').append(summary);
function updateStatus() {
  if (!G) return;
  const r=G.run, rule=rules[selected];
  summary.innerHTML=`<span>正しく <b>${r.correct}</b> / ${rule.correct}打</span>
    <span>正確さ <b>${percent(r)}</b> / ${rule.percent}%</span><span>ミス <b>${r.miss}</b>回</span>`;
  summary.classList.toggle('ok',passes(r,rule));
}
function verdict(r,rule) {
  const missing=[];
  if (r.correct<rule.correct) missing.push('あと'+(rule.correct-r.correct)+'打');
  if (r.correct*100<(r.correct+r.miss)*rule.percent) missing.push('正確さが目標に届かず');
  return passes(r,rule) ? '<b class="yes">合格</b>' : '<b class="no">'+missing.join('・')+'</b>';
}
function finish() {
  const g=G;
  G=null;lastEnd=performance.now();sfx.end();
  const r=g.run, passed=passes(r,rules[selected]);
  trials.unshift({mode:g.mode.name,run:r});
  trials.length=Math.min(5,trials.length);
  go('result');
  $('#result').innerHTML=`<main class="sheet">
    <header><div><small>${g.mode.name}　／　60秒　／　${line(rules[selected])} で合格</small>
    <h1 class="${passed?'yes':''}">${passed?'合格！':'もう一度チャレンジ！'}</h1></div>
    <canvas id="friend" width="240" height="220"></canvas></header>
    <div class="figures"><span>正しく打った数<b>${r.correct}打</b></span><span>正確さ<b>${percent(r)}</b></span>
      <span>ミス<b>${r.miss}回</b></span><span>ミスなし連続<b>${r.maxStreak}打</b></span></div>
    <div class="result-row">
      <section><h2>合格ラインを比べる</h2>
      ${presets.map((rule,i)=>`<div class="judge ${selected===i?'chosen':''}"><i>${code(i)}</i>${line(rule)}${verdict(r,rule)}</div>`).join('')}
      ${controls()}</section>
      <section><h2>最近の記録 <small>この画面を開いてから</small></h2>
      ${trials.map((t,i)=>`<div class="attempt"><small>${i?i+'回前':'今回'}</small><span>${t.mode}</span><b>${t.run.correct}打</b><b>${percent(t.run)}</b></div>`).join('')}
      </section>
    </div>
    <footer><button class="btn" id="back">条件を変える <span class="kbd">Esc</span></button>
    <button class="btn primary" id="retry">もう一回 <span class="kbd">Space</span></button></footer>
    </main>`;
  drawBadgeBird($('#friend').getContext('2d'),110,123,67,outfits[modeIndex],{mood:passed?'happy':'normal'});
  const judge=()=>{$('#verdict').innerHTML=passes(r,custom)?'<b class="yes">合格</b>':'<b class="no">未達成</b>';};
  bindControls(judge);judge();
  $('#back').onclick=renderTitle;
  $('#retry').onclick=start;
}
addEventListener('keydown',e=>{
  if(scene==='play' && G) return playKey(e);
  if(e.repeat || e.isComposing) return;
  if(e.key==='Escape') {e.preventDefault();renderTitle();return;}
  if(e.key===' ') {
    e.preventDefault();
    if(scene==='title' || performance.now()-lastEnd>750) start();
  }
});
addEventListener('compositionstart',()=>{if(scene==='play')$('#ime').classList.add('on');});
setInterval(updateStatus,120);
