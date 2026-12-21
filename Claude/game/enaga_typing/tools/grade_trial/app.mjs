import {drawBg, snowyBranch} from '../../js/enaga.js';
import {portrait, drawBadgeBird} from '../../js/badges.js';
import {sfx, snd, say} from '../../js/sound.js';
import {medalNames} from '../../js/grades.mjs';
import {record} from '../../js/wordbook.mjs';
import {trials, pick, leftMs, result} from './rules.mjs';

const $ = id => document.getElementById(id);
const words = JSON.parse($('vocabulary').textContent);
const key = 'enaga_grade_trial_v001';
let saved = {}, players = {}, writable = true;
try {
  saved = JSON.parse(localStorage.getItem(key)) || {};
  players = JSON.parse(localStorage.getItem('enaga_typing_v1'))?.players || {};
} catch { writable = false; }
const names = Object.keys(players);
$('player').add(new Option('小学校の単語', ''));
for (const name of names) $('player').add(new Option(name+' の単語帳',name));
$('player').hidden = !names.length;
$('player').onchange = home;
snd.muted = !!saved.muted;
function save() {
  try {localStorage.setItem(key,JSON.stringify(saved));} catch { writable = false; }
}
function sound() { $('sound').textContent = snd.muted ? '音　オフ' : '音　オン'; }
$('sound').onclick = () => { saved.muted = snd.muted = !snd.muted; sound(); save(); sfx.start(); };
sound();
function resize() {
  document.querySelector('main').style.transform = `translate(-50%,-50%) scale(${Math.min(innerWidth/1280,innerHeight/720)})`;
}
resize();
window.addEventListener('resize',resize);

let scene, index = 0, selected, run, book;
function show(next) {
  document.activeElement?.blur();
  scene = next;
  for (const s of document.querySelectorAll('section')) s.hidden = s.id !== next;
}
function home() {
  show('home');
  run = null;
  const id = 'test:'+ $('player').value;
  book = saved[id] ||= {history:{}, recent:{}};
  $('save').textContent = writable ? 'このブラウザーに試験の記録を保存します。本編の記録は変わりません。' : 'この画面を閉じると試験の記録は消えます。';
  $('options').replaceChildren();
  trials.forEach((exam,i) => {
    const btn = document.createElement('button');
    const last = book.history[exam.level]?.[0];
    const mark = !last ? 'まだ記録なし' : last.color ? '前回　'+medalNames[last.color]+'で合格' : `前回　${last.done}問クリア`;
    btn.className = 'choice';
    btn.innerHTML = `<canvas width="160" height="142"></canvas><strong>${exam.level}級</strong>
      <b>${exam.seconds}秒　${exam.questions}問</b><small>全 ${exam.letters} 文字</small><em>${mark}</em>`;
    portrait(btn.firstChild,exam.outfit);
    btn.onclick = () => choose(i);
    $('options').append(btn);
  });
  choose(index);
}

function choose(i) {
  index = (i+trials.length)%trials.length;
  const e = trials[index];
  [...$('options').children].forEach((el,n) => el.setAttribute('aria-pressed', String(n === index)));
  selected = pick(e, words, players[$('player').value]?.words, book.recent);
  const source = selected.known ? '選んだ単語帳で打ったことのある単語' :
    ($('player').value ? '単語が足りないため、小学校の400語' : '小学校の400語');
  $('source').textContent = source+'から出題。'+(e.weakPercent ? '後半はミスした単語を多めに出すよ。' : 'まずは短い単語からスタート！');
  $('start').innerHTML = e.level+'級にチャレンジ　<kbd>Space</kbd>';
}

function start() {
  const exam = trials[index];
  show('play');
  run = {exam, list:selected.list, done:0, pos:0, correct:0, misses:0, start:null, dirty:false, records:[], waiting:0, queue:[]};
  $('level').textContent = `${exam.level}級　見て打つ　／　全${exam.questions}問`;
  $('tip').textContent = '打ち始めると時計が動くよ。ミス1回で −1秒';
  $('loss').getAnimations().forEach(a=>a.cancel());
  update(performance.now());
  progress();
  nextWord();
}

function progress() {
  const {exam,done} = run;
  const n = exam.questions-done;
  $('left').innerHTML = (n===1 ? 'ラスト' : 'あと')+` <b>${n}</b> 問`;
  $('left').classList.toggle('last',n<=3);
  const c = $('perch').getContext('2d');
  c.clearRect(0,0,1140,94);
  snowyBranch(c,14,1126,77,11);
  const step = 1080/exam.questions;
  const r = step*.38;
  for (let i=0; i<exam.questions; i++) {
    const x = 30+step*(i+.5);
    const y = 71-r*1.12+4*Math.sin(i*Math.PI/exam.questions);
    if (i<done) drawBadgeBird(c,x,y,r,exam.outfit,{mood:'happy'});
    else {
      c.beginPath();
      c.arc(x,y, r*.64,0,Math.PI*2);
      c.fillStyle = '#ffffffbf'; c.fill();
      c.lineWidth = 2.5; c.strokeStyle = '#97b8d6'; c.stroke();
    }
  }
}
function nextWord() {
  const w = run.list[run.done];
  $('ja').textContent = w.ja;
  say(w.w);
  render();
}
function render(wrong=false) {
  const {list,done,pos} = run;
  $('word').innerHTML = [...list[done].w].map((ch,i) => {
    const cls = i<pos ? 'done' : i===pos ? (wrong?'current wrong':'current') : '';
    return `<span class="${cls}">${ch}</span>`;
  }).join('');
}
function update(now) {
  const ms = Math.max(0,leftMs(run,now));
  $('time').style.width = (ms/(run.exam.seconds*10))+'%';
  $('time').classList.toggle('low',ms<=10000);
  $('seconds').textContent = Math.ceil(ms/1000)+'秒';
  $('miss').textContent = run.misses ? `ミス ${run.misses}回　／　−${run.misses}秒` : 'ミス 0回';
}
function type(k,now) {
  if (leftMs(run,now)<=0) return finish(now);
  if (run.waiting) { run.queue.push(k); return; }
  if (run.start===null) { run.start=now; sfx.start(); }
  $('tip').textContent = `${run.done} / ${run.exam.questions} 問クリア`;
  const current = run.list[run.done].w;
  if (k!==current[run.pos].toLowerCase()) {
    run.misses++;
    run.dirty = true;
    sfx.miss();
    render(true);
    $('loss').animate([{opacity:1,transform:'translateY(10px)'},{opacity:0,transform:'translateY(-25px)'}],{duration:640});
    update(now);
    if (leftMs(run,now)<=0) finish(now);
    return;
  }
  run.correct++; run.pos++;
  sfx.pip(1);
  render();
  if (run.pos!==current.length) return;
  run.records.push([current,!run.dirty]);
  run.done++;
  if (run.done===run.exam.questions) return finish(now);
  run.pos=0; run.dirty=false;
  run.waiting = now+260;
  sfx.word();
  progress();
  $('tip').textContent = `${run.done} / ${run.exam.questions} 問クリア`;
}
function advance(now) {
  if (leftMs(run,now)<=0) return finish(now);
  if (run.waiting && now>=run.waiting) {
    run.waiting = 0;
    nextWord();
    while (scene==='play' && !run.waiting && run.queue.length) type(run.queue.shift(),now);
  }
}
const sec = ms => (ms/1000).toFixed(1)+'秒';
function finish(now) {
  const r = result(run,now), e = run.exam;
  show('results');
  const history = book.history[e.level] ||= [];
  const prev = history[0];
  history.unshift(r);
  history.length = Math.min(history.length, 10);
  if (!r.color && run.dirty) run.records.push([run.list[r.done].w,false]);
  for (const [word,clean] of run.records) record(book.recent,word,'see',clean);
  save();
  const bird = $('bird');
  bird.getContext('2d').clearRect(0,0,bird.width,bird.height);
  portrait(bird,e.outfit);
  $('resultLevel').textContent = `${e.level}級　${e.seconds}秒・${e.questions}問・${e.letters}文字`;
  $('headline').textContent = r.color ? '合格！' : `あと ${e.questions-r.done} 問だったよ！`;
  $('stamp').className = 'stamp '+(r.color||'silver');
  $('stamp').textContent = r.color ? medalNames[r.color]+'の認定証' : `残り ${e.letters-r.correct} 文字`;
  const stats = [['クリア',`${r.done} / ${e.questions}問`],['正確さ',r.acc.toFixed(1)+'%'],['正しく打った数',r.correct+'打'],['ミス',r.misses+'回']];
  $('stats').innerHTML = stats.map(([label,v])=>`<div>${label}<b>${v}</b></div>`).join('');
  $('detail').textContent = `打った時間 ${sec(r.ms)} ＋ ミス ${r.misses}秒　／　${r.color?'残り '+sec(leftMs(run,now)):'時間切れ'}`;
  $('previous').textContent = !writable ? '保存できません。この画面を閉じると記録は消えます。' : prev ?
    `前回の${e.level}級　${prev.done}問クリア　正確さ ${prev.acc}%　ミス ${prev.misses}回　${prev.color?medalNames[prev.color]+'で合格':'時間切れ'}` :
    'このブラウザーに試験の記録を保存しました。本編の級は変わりません。';
  if (r.color) sfx.fanfare(); else sfx.timeup();
}

$('start').onclick = $('again').onclick = start;
$('fresh').onclick = () => { choose(index); start(); };
$('back').onclick = $('quit').onclick = home;
window.addEventListener('keydown',ev => {
  if (ev.ctrlKey || ev.altKey || ev.metaKey || ev.target.tagName==='SELECT') return;
  if (ev.isComposing || ev.keyCode===229 || ev.key==='Process') {
    if (scene==='play') $('tip').textContent = '日本語入力をオフにしてね';
    return;
  }
  if (ev.key===' ') ev.preventDefault();
  if (ev.repeat) return;
  if (ev.key==='Escape' && scene!=='home') return home();
  if (scene==='home' && ['ArrowRight','ArrowLeft'].includes(ev.key)) {
    choose(index+(ev.key==='ArrowRight'?1:-1));
    return;
  }
  if (scene!=='play') {
    if (ev.key===' ') start();
    return;
  }
  const now = performance.now();
  advance(now);
  if (scene!=='play') return;
  if (ev.key==='Enter') { ev.preventDefault(); say(run.list[run.done].w); return; }
  if (ev.key.length!==1 || ev.key===' ') return;
  ev.preventDefault();
  type(ev.key.normalize('NFKC').toLowerCase(),now);
});

let last=0;
function frame(now) {
  drawBg($('snow').getContext('2d'),1280,720,now,Math.min(64,now-last));
  last=now;
  if (scene==='play') {
    const t = performance.now();
    advance(t);
    if (scene==='play') update(t);
  }
  requestAnimationFrame(frame);
}
home();
requestAnimationFrame(frame);
