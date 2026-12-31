import {openBrowserSave} from './cloud-save.mjs?v=1';
import {usableName} from './save-store.mjs?v=1';
// シマエナガの えいご タイピング：画面・入力・記録・描画
import {drawEnaga, snowyBranch, blinkNow, LINE, rr} from './enaga.js';
import {snd, sfx, say, preload, ac} from './sound.js?v=heart';
import {DURATION, newRun, hit, miss, inBonus, xpNeed, accuracy, weakKeys, rankOf, nextRank} from './score.mjs';
import {MODES, modeById, showJa, HINT_MS, HINT_FIRST_MS} from './modes.mjs';
import {record, statusOf, overall, goodIn, learnedCount, weakWords, makePicker} from './wordbook.mjs?v=progress1';
import {buildTitles, buildLegacyTitles, GROUPS, nearest, seriesOf} from './titles.mjs?v=titles50';
import {EXAMS, avatar, earned, levelName, progress, rememberProgress, available, unlockAt, recordExam, guestBird, bonusQuestion, examInfo, supportSeconds, examWords, medal, medalNames} from './grades.mjs?v=cheer1';
import {birdHTML, certLabel, paintBirds, showAlbum, showCertificate, showBonus} from './album.js?v=cheer1';
import {drawBadgeBird} from './badges.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const TITLE_LABEL = '<ruby>称号<rt>しょうごう</rt></ruby>';
const Q = new URLSearchParams(location.search);
const PLAY_SEC = +Q.get('t') || DURATION;   // テスト用：?t=5 で 5秒
const STAGES = [{id: 'elem', name: '小学校'}, {id: 'jh1', name: '中1'}, {id: 'jh2', name: '中2'}, {id: 'jh3', name: '中3'}];

// ---------- データ ----------
const DATA = Object.fromEntries(await Promise.all(STAGES.map(async st => [st.id, await (await fetch(`data/words_${st.id}.json?v=rank-titles`)).json()])));
const THEME_WORDS = Object.fromEntries(Object.keys(DATA.elem.themes).map(k => [k, DATA.elem.words.filter(w => w.t === k)]));
const ALL_WORDS = STAGES.flatMap(st => DATA[st.id].words);
const stageNames = STAGES.map(st => [st.id, st.name]);
const TITLES = buildTitles(stageNames);
const LEGACY = buildLegacyTitles(DATA.elem.themes, stageNames);
const titleCount = p => TITLES.filter(t => p.titles?.[t.id]).length;

// ---------- 記録 ----------
const KEY = 'enaga_typing_v1';
const saveStore = await openBrowserSave({key: KEY});
let S=saveStore.data;
S.players ||= {}; S.last ||= {name: '', stage: 'elem', mode: 'see'}; S.opt ||= {voiceOn: true, voiceVol: 1, sfxVol: .8};
Object.assign(snd,S.opt);
const save=()=>saveStore.save();
const blankPlayer = () => ({best: {}, words: {}, enaga: 0, titles: {}, tSeen: {}, equip: null, days: {}, dayModes: {}, dayStreak: 0, lastDay: '',
  plays: 0, perfect: 0, streakMax: 0, comeback: 0, secret: {}});
const P = () => { const n = S.last.name || 'ゲスト'; return S.players[n] ||= blankPlayer(); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const words = () => DATA[S.last.stage]?.words || DATA.elem.words;
const recKey = (stage, mode, weak) => `${weak ? 'weak' : stage}/${mode}`;

function titleCtx(p) {
  const stage = Object.fromEntries(STAGES.map(st => [st.id, {learned: learnedCount(p.words, DATA[st.id].words), total: DATA[st.id].words.length}]));
  const A = ALL_WORDS;
  return {stage, learned: learnedCount(p.words, A), listenGood: goodIn(p.words, A, 'listen').length, voiceGood: goodIn(p.words, A, 'voice').length,
    comeback: p.comeback, streakMax: p.streakMax, perfect: p.perfect, enaga: p.enaga, days: Object.keys(p.days).length, dayStreak: p.dayStreak, plays: p.plays, secret: p.secret};
}
function checkTitles(p) {
  const c = titleCtx(p), got = [];
  for (const t of TITLES) if (!p.titles[t.id] && t.test(c)) { p.titles[t.id] = Date.now(); got.push(t); }
  // 同時に取ったときは、同じ系列でより上の称号を先に見せる。
  return got.reverse();
}
const titleById = id => TITLES.find(t => t.id === id) || LEGACY.find(t => t.id === id);
function equipTitle(id) {
  const p = P();
  p.equip = p.equip === id ? null : id;
  save();
}
const ttlHTML = (t, size = '') => t ? `<span class="ttl" style="${size}"><span class="en"><ruby>${esc(t.en)}<rt>${esc(t.kana)}</rt></ruby></span><span class="ja">${esc(t.ja)}</span></span>` : '';

// ---------- 画面 ----------
let scene = 'title';
function go(s) { scene = s; document.body.className = 's-' + s; }
function fit() { const k = Math.min(innerWidth / 1280, innerHeight / 720); $('#frame').style.setProperty('--k', k); }
addEventListener('resize', fit); fit();

// ---------- タイトル ----------
function renderTitle() {
  const mode = modeById(S.last.mode);
  $('#title').innerHTML = `
  <div class="left">
    <h1 class="logo">シマエナガの英語タイピング<small>打つたびにシマエナガがやってくる。60秒で何羽集まるかな？</small></h1>
    <div class="panel box who row" id="who">
      <label class="lab" for="nameIn">名前</label>
      <div class="name-field">
        <input id="nameIn" maxlength="12" value="${esc(S.last.name)}" placeholder="名前を入れてね" autocomplete="off">
        <details id="namePicker"><summary aria-label="記録がある名前">▼</summary><div id="names"></div></details>
      </div>
      <span class="equip"></span>
    </div>
    <div class="panel box">
      <div class="row"><span class="lab">ステージ</span>${STAGES.map(st => `<button class="chip ${S.last.stage === st.id ? 'sel' : ''}" data-stage="${st.id}">${st.name}</button>`).join('')}<span class="legend" id="stageProgress"></span></div>
    </div>
    <div class="panel box">
      <div class="row" style="margin-bottom:8px"><span class="lab">モード</span><span class="legend">ベスト記録はモード別</span></div>
      <div class="modes">${MODES.map(m => `<button class="mode ${m.id === mode.id ? 'sel' : ''}" data-mode="${m.id}"><b>${m.name}</b><small>${m.desc}</small><i></i></button>`).join('')}</div>
    </div>
    <div class="panel box row vol">
      <label><input type="checkbox" id="vOn" ${snd.voiceOn ? 'checked' : ''}> 英語の声</label>
      <input type="range" id="vVol" min="0" max="1" step=".1" value="${snd.voiceVol}">
      <span style="margin-left:12px">ゲームの音</span><input type="range" id="sVol" min="0" max="1" step=".1" value="${snd.sfxVol}">
    </div>
    <div class="startrow"><button class="btn primary startbtn" id="startBtn">スタート　<span class="kbd">Space</span></button></div>
    <div class="menu2">
      <button class="btn" id="goBook">単語帳 <small></small></button>
      <button class="btn" id="goTitles"></button>
      <button class="btn" id="goRanking">ランキング</button>
    </div>
  </div>
  <div class="tright"><div class="count"></div><div id="learning" class="panel"></div></div>`;
  const ni = $('#nameIn');
  const picker = $('#namePicker'), toggle = picker.querySelector('summary'), choices = $('#names');
  function setName(name) {
    if(name && !usableName(name)) {ni.value=S.last.name;return;}
    ni.value = name;
    if (name === S.last.name) return;
    S.last.name = name;
    refreshTitlePlayer();
    save();
  }
  ni.onchange = () => setName(ni.value.trim());
  ni.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) ni.blur(); };
  toggle.onclick = () => {
    if (picker.open) return;
    choices.innerHTML = Object.keys(S.players).map(n =>
      `<button type="button" data-name="${esc(n)}"${n === S.last.name ? ' aria-current="true"' : ''}>${esc(n)}</button>`
    ).join('') || '<span class="lab">まだ名前がないよ</span>';
  };
  choices.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    setName(button.dataset.name);
    toggle.focus();
    picker.open = false;
  };
  picker.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape' && picker.open) { toggle.focus(); picker.open = false; }
  };
  picker.onfocusout = e => { if (e.relatedTarget && !picker.contains(e.relatedTarget)) picker.open = false; };
  document.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { S.last.stage = b.dataset.stage; save(); renderTitle(); });
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.last.mode = b.dataset.mode; save(); renderTitle(); });
  $('#vOn').onchange = e => { snd.voiceOn = e.target.checked; S.opt.voiceOn = snd.voiceOn; save(); };
  $('#vVol').oninput = e => { snd.voiceVol = +e.target.value; S.opt.voiceVol = snd.voiceVol; save(); };
  $('#vVol').onchange = () => say('hello');
  $('#sVol').oninput = e => { snd.sfxVol = +e.target.value; S.opt.sfxVol = snd.sfxVol; save(); sfx.pip(); };
  $('#startBtn').onclick = () => startGame();
  $('#goBook').onclick = () => openBook();
  $('#goTitles').onclick = () => openTitles();
  $('#goRanking').onclick = openRanking;
  refreshTitlePlayer();
}
function refreshTitlePlayer() {
  const p = S.last.name ? P() : S.players['ゲスト'] || blankPlayer();
  const newT = TITLES.filter(t => p.titles[t.id] && !p.tSeen[t.id]).length;
  const progress = progressText(p, words());
  $('#who .equip').innerHTML = p.equip ? ttlHTML(titleById(p.equip)) : `<span class="lab">${TITLE_LABEL}を取ったらつけられるよ</span>`;
  $('#stageProgress').textContent = `${words().length}語 ・ ${progress}`;
  if (!available(p, S.last.mode)) S.last.mode = 'see';
  document.querySelectorAll('#title [data-mode]').forEach(b => {
    const score = p.best[recKey(S.last.stage, b.dataset.mode)]?.score;
    b.disabled = !available(p, b.dataset.mode);
    b.classList.toggle('sel', S.last.mode === b.dataset.mode);
    b.querySelector('i').textContent = b.disabled ? levelName(unlockAt(b.dataset.mode).level) + 'から遊べるよ' :
      score == null ? 'まだ' : `ベスト ${score}羽 ${rankOf(score) || ''}`;
  });
  learningPanel(p);
  $('#goBook small').textContent = progress;
  $('#goTitles').innerHTML = `${TITLE_LABEL} <small>${titleCount(p)} / ${TITLES.length} ${newT ? `<em class="newbadge">NEW ${newT}</em>` : ''}</small>`;
  $('#title .count').innerHTML = `${esc(S.last.name || 'ゲスト')} の シマエナガ <b>${p.enaga.toLocaleString()}</b> 羽`;
  forestCounts = digits(p.enaga);
}
function progressText(p, W) {
  const seen = W.filter(w => p.words[w.w.toLowerCase()]).length, lr = learnedCount(p.words, W);
  return seen ? `打った ${seen}語${lr ? ` ・ 覚えた ${lr}語` : ''}` : 'まだ 0語';
}
function needName() {
  if (S.last.name) return false;
  const w = $('#who'); w.classList.remove('need'); void w.offsetWidth; w.classList.add('need'); $('#nameIn').focus(); return true;
}

// ---------- 級と認定証 ----------
let closeAward, bonusKey;
const goalName = s => s.kind === 'seen' ? '打った単語' : `「${modeById(s.kind).name}」で上手`;
function learningPanel(p) {
  const panel = $('#learning');
  const {level, exam, step, ready} = progress(p, DATA.elem.words);
  const icon = avatar(p) || exam || EXAMS.at(-1);
  const start = exam && (EXAMS[EXAMS.indexOf(exam)-1]?.level ?? 50);
  const track = exam ? Array.from({length:start-exam.level+1},(_,i) => {
    const n = start-i;
    return `<span class="${n===level ? 'now' : n>level ? 'reached' : n===exam.level ? 'last' : ''}">${levelName(n)}${n===exam.level?' 試験':''}</span>`;
  }).join('<i></i>') : '';
  panel.innerHTML = `<div class="grade-top">${birdHTML(icon)}
    <div><h2>${levelName(level)}</h2><strong>${exam ? '次は ' + levelName(exam.level) + '「' + exam.name + '」' : '全17回の試験に合格！'}</strong>
    <p class="legend">${exam ? '小学校 ・ ' + modeById(exam.mode).name : '「日本語だけ」で力をためそう'}</p></div></div>
    ${exam ? `<div class="track">${track}</div>
      <div class="progress-line"><span>${ready ? '受験の目標を達成！' : goalName(step)}</span>
        <span>${ready ? levelName(exam.level)+'の試験' : step.value+' / '+step.goal+'語'}</span></div>
      <progress value="${ready ? step.goal : step.value}" max="${step.goal}"></progress>
      <div class="smallnote">${ready ? examInfo(exam,p) : 'あと ' + (step.goal-step.value) + '語で ' + levelName(level-1) +
        (level-1 === exam.level ? 'の試験にチャレンジ！' : '！') +
        (step.kind === 'seen' ? '' : '　上手 ＝ 最近3回、ヒントもミスもなし')}</div>` : ''}
    <div class="grade-controls"><button class="btn" id="goAlbum">${certLabel}　${earned(p).length} / 17</button>
    ${ready ? `<button class="btn primary" id="goExam">${levelName(exam.level)}の試験を受ける</button>` : ''}</div>`;
  paintBirds(panel);
  $('#goAlbum').onclick = () => { if (!needName()) album(); };
  if (ready) $('#goExam').onclick = () => startGame(false,exam);
}
function album() {
  go('awards');
  bonusKey = null;
  closeAward = () => {
    if ($('#logBack')) { $('#logBack').click(); return; }
    go('title'); renderTitle(); $('#startBtn').focus();
  };
  showAlbum($('#awards'),P(),progress(P(),DATA.elem.words).exam, e => certificate(e,false), closeAward);
}
function certificate(exam, fresh) {
  go('awards');
  bonusKey = null;
  closeAward = fresh ? () => { go('result'); $('#rAgain').focus(); } : album;
  showCertificate($('#awards'),S.last.name,P(),exam,save,closeAward,fresh, () => startGame(false,exam));
}
function afterExam(g) {
  if (!g.passed) return;
  const q = !g.retake && bonusQuestion(g.exam,P(),DATA.elem.words);
  const done = () => {
    bonusKey = null;
    sfx.fanfare(); certificate(g.exam,true);
  };
  if (!q) return done();
  go('awards');
  closeAward = done;
  bonusKey = showBonus($('#awards'),g.exam,q,say,done);
}

// ---------- プレイ ----------
let G = null;
function startGame(onlyWeak = false, exam = null) {
  if(!saveStore.canPlay || !$('#saveOverlay').hidden)return;
  if (needName()) return;
  const p = P(), before = rememberProgress(p,DATA.elem.words);
  const retake = !!(exam && p.certificates?.[exam.level]);
  if (exam && !retake && (!before.ready || before.exam !== exam)) return;
  const mode = modeById(exam?.mode || S.last.mode);
  if (!available(p,mode.id)) return;
  const stage = exam ? 'elem' : S.last.stage;
  const pool = DATA[stage].words;
  const questions = exam && examWords(exam,p,pool);
  if (exam && questions.length !== exam.questions) return;
  ac(); try { document.activeElement?.blur(); } catch (e) {}
  const support = exam ? supportSeconds(p,exam) : 0;
  G = {mode, stage, exam, retake, before, birds:earned(p), onlyWeak, run: newRun(), started: false, t0: 0, over: false, words: [], cur: null,
    duration: exam ? exam.seconds + support : PLAY_SEC,
    pick: exam ? () => questions.shift() : makePicker(pool, {rec: p.words, modeId: mode.id, onlyWeak}), lastKey: performance.now()};
  branches = []; front = newBranch(); flying = []; sparks = []; pops = [];
  go('play');
  $('#play').classList.toggle('exam',!!exam);
  $('#word').classList.remove('clear');
  if (exam) {
    $('#examSupport').textContent = support ? `シマエナガの応援 ＋${support}秒` : '';
    $('#examLoss').getAnimations().forEach(a=>a.cancel());
  }
  $('#pMode').textContent = `${exam ? levelName(exam.level)+'の試験' : STAGES.find(s => s.id === stage).name} ・ ${mode.name}${onlyWeak ? ' ・ 苦手練習' : ''}`;
  $('#pWho').innerHTML = `${p.equip ? ttlHTML(titleById(p.equip), 'font-size:13px') + ' ' : ''}${esc(S.last.name)}`;
  $('#pReplay').style.visibility = mode.voice ? 'visible' : 'hidden';
  $('#ime').classList.remove('on');
  nextWord(); updHud();
  $('#pWait').textContent = exam ? `最初の1打でスタート！　${G.duration}秒で全${exam.questions}問　ミス1回で−1秒` : '打ち始めると60秒スタート';
}
const CLEAR_MS = 260;
const OVER_IDLE_MS = 12000;
function nextWord() {
  const w = G.next || G.pick(); G.next = null;
  G.cur = {w, chars: [...w.w], pos: 0, told: new Set(), hint: -1, missAt: new Set(), clean: true, shownAt: performance.now()};
  G.lastKey = performance.now();
  preload(w.w);
  if (G.mode.voice) say(w.w);
  const p = P(); $('#pWeak').textContent = statusOf(p.words[w.w.toLowerCase()], G.mode.id) === 'weak' ? '● 苦手な単語' : '';
  renderWord();
  frontPrepare(w);
}
function renderWord(badPos = -1) {
  const c = G.cur, en = G.mode.en;
  $('#word').dataset.w = c.w.w;
  $('#word').innerHTML = c.chars.map((ch, i) => {
    let cls, t = ch;
    if (i < c.pos) cls = 'done' + (c.told.has(i) ? ' told' : '');
    else if (i === c.pos) { cls = 'cur'; if (!en) { if (c.told.has(i)) cls += ' shown'; else if (c.hint === i) cls += ' hint'; else { t = '_'; cls += ' blank'; } } }
    else { cls = en ? 'rest' : 'blank'; if (!en) t = '_'; }
    if (i === badPos) cls += ' bad';
    return `<span class="${cls}">${esc(t)}</span>`;
  }).join('');
  const ja = $('#ja'); ja.textContent = c.w.ja; ja.classList.toggle('hidden', !showJa(G.mode, c.w));
}
// 普通のプレイではミスを時間から引かない。
function timeLeft(g, now) {
  return (g.duration - (g.exam ? g.run.miss : 0))*1000 - (g.started ? now-g.t0 : 0);
}
function updHud() {
  const r = G.run;
  $('#pScore').textContent = r.score.toLocaleString(); $('#pLv').textContent = r.L; $('#pPer').textContent = G.over ? '' : `1打で ${r.L}羽`;
  $('#pXp i').style.width = (100 * r.xp / xpNeed(r.L)) + '%';
  $('#pXp').classList.toggle('bonus', inBonus(r)); $('#pBonus').classList.toggle('on', inBonus(r));
  const left = Math.max(0, timeLeft(G,performance.now())/1000);
  if (G.exam) {
    const remaining = G.exam.questions - G.words.length;
    $('#examTime').style.width = (100 * left / G.duration) + '%';
    $('#examTime').dataset.state = left <= 10 ? 'low' : left <= 20 ? 'soon' : '';
    $('#examSeconds').textContent = Math.ceil(left) + '秒';
    $('#examNumber').textContent = remaining;
    $('#examPrefix').textContent = remaining===1 ? 'ラスト' : 'あと';
    $('#examLeft').classList.toggle('last',remaining <= 3);
    $('#examMiss').textContent = `ミス ${r.miss}回` + (r.miss ? `　−${r.miss}秒` : '');
    if (G.started) $('#pWait').textContent = `${G.words.length} / ${G.exam.questions} 問クリア`;
  }
  $('#tBar').style.width = (100 * left / G.duration) + '%'; $('#tTxt').textContent = G.over ? '時間切れ・最後の1語' : `残り ${Math.ceil(left)}秒`;
}
function playKey(e) {
  if (e.key === 'Escape') { G = null; go('title'); renderTitle(); return; }
  if (e.key === 'Enter') { if (G.mode.voice) say(G.cur.w.w); e.preventDefault(); return; }
  if (e.isComposing || e.key === 'Process' || e.keyCode === 229) { $('#ime').classList.add('on'); sfx.ime(); e.preventDefault(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  let k = e.key; if (!k || k.length !== 1) return;
  k = k.normalize('NFKC');
  if (k === ' ') { e.preventDefault(); return; }
  if (/[ぁ-んァ-ン一-龯]/.test(k)) { $('#ime').classList.add('on'); sfx.ime(); return; }
  $('#ime').classList.remove('on');
  e.preventDefault();
  if (G.hold) { G.queue.push(k); return; }   // 打ち終えた単語を 見せている間の キーは 次の単語へ 回す
  typeKey(k);
}
function typeKey(k) {
  const c = G.cur, want = c.chars[c.pos].toLowerCase();
  G.lastKey = performance.now();
  if (G.exam && timeLeft(G,G.lastKey)<=0) return finish();
  if (!G.started && (k.toLowerCase() === want || G.exam)) {
    G.started = true; G.t0 = G.lastKey; $('#pWait').textContent = ''; sfx.start();
  }
  if (k.toLowerCase() === want) {
    // 時間切れの あとは 最後の 単語を 打ちきるだけ（スコアには 足さない）
    const {got, up} = G.over ? {got: 1, up: false} : hit(G.run, want);
    if (c.hint === c.pos) { c.told.add(c.pos); c.clean = false; }
    spawnBird(c.chars[c.pos], c.pos, got);
    c.pos++; c.hint = -1;
    sfx.pip(G.over ? 0 : G.run.streak, !G.over && inBonus(G.run));
    if (up) { sfx.level(); levelFlash = performance.now(); }
    if (c.pos >= c.chars.length) wordDone(); else renderWord();
  } else {
    if (!G.started) return;   // 始まる前の まちがいは 数えない
    if (!G.over) miss(G.run, want);
    sfx.miss(); c.clean = false; c.missAt.add(c.pos);
    if (!G.mode.en) c.told.add(c.pos);
    renderWord(c.pos); bumpOops();
    if (G.exam) {
      $('#examLoss').animate([{opacity:1,transform:'translateY(10px)'},{opacity:0,transform:'translateY(-24px)'}],{duration:640});
      if (timeLeft(G,G.lastKey)<=0) return finish();
    }
  }
  if (G) updHud();
}
function wordDone() {
  const c = G.cur, p = P();
  sfx.word(G.run.streak);
  if (!G.mode.voice) say(c.w.w);   // 日本語だけ：答え合わせで 声を出す
  const r = record(p.words, c.w.w, G.mode.id, c.clean);
  const history = p.words[c.w.w.toLowerCase()];
  history.lastPlay = p.plays+1;
  if (r.comeback) { p.comeback++; (history.recovered ||= {})[G.mode.id] = true; }
  if (G.stage === 'elem' && r.after === 'good' && r.before !== 'good' && ['see','jp'].includes(G.mode.id)) {
    const theme = c.w.t, mode = G.mode.id;
    if (themeComplete(p, theme, mode)) (p.themeMarks ||= {})[`${theme}_${mode}`] = true;
  }
  if (G.stage === 'elem' && r.after === 'good' && r.before !== 'good' && p.firstGood === undefined) {
    // 旧版で既に上手な語があるときは、最初の1語を推測しない。
    const known = DATA.elem.words.some(w => w.w !== c.w.w &&
      MODES.some(m => statusOf(p.words[w.w.toLowerCase()],m.id) === 'good'));
    p.firstGood = known ? null : c.w.w;
  }
  G.words.push({w: c.w, clean: c.clean, missAt: [...c.missAt], told: [...c.told]});
  if (c.clean && c.w.w === 'Wednesday') p.secret.wed = true;
  if (c.w.w === ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]) p.secret.today = true;
  frontPack(c.w);
  if (G.exam && G.words.length === G.exam.questions) return finish();
  if (G.over) { renderWord(); $('#word').classList.add('clear'); G.hold = true; const g = G; setTimeout(() => { if (G === g) finish(); }, CLEAR_MS + 200); return; }
  // 最後の1文字まで 打った単語を 少しだけ 見せてから 次へ。その間の キーは ためておき、次の単語に そのまま 打つ
  renderWord(); $('#word').classList.add('clear');
  const g = G; g.hold = true; g.queue = [];
  g.next = g.pick(); preload(g.next.w);
  setTimeout(() => {
    if (G !== g) return;
    g.hold = false; $('#word').classList.remove('clear');
    nextWord();
    for (const k of g.queue.splice(0)) { if (G !== g || g.hold) { if (G === g) g.queue.push(k); continue; } typeKey(k); }
  }, CLEAR_MS);
}
function tick() {
  if (scene !== 'play' || !G) return;
  const now = performance.now(), c = G.cur;
  if (!G.hold && !G.mode.en && c.hint < 0 && !c.told.has(c.pos) && now - G.lastKey > (c.pos ? HINT_MS : HINT_FIRST_MS)) { c.hint = c.pos; renderWord(); }
  if (G.started) {
    updHud();
    if (!G.over && timeLeft(G,now)<=0) {
      if (G.exam) return finish();
      // 打ちかけの 単語は 最後まで 打たせる。打ちはじめる前なら そのまま おわり
      if (G.hold || c.pos === 0) return finish();
      G.over = true; sfx.timeup();
      $('#pWait').textContent = '時間切れ！ 最後の単語を打ち切ろう';
    }
    // 打ちきりの 途中で 手が 止まったら おわり
    if (G.over && !G.hold && now - G.lastKey > OVER_IDLE_MS) finish();
  }
}
setInterval(tick, 100);

// ---------- 結果 ----------
let R = null, resultAt = 0;
function finish() {
  const g = G, r = g.run, p = P(), key = recKey(g.stage, g.mode.id, g.onlyWeak), d = today();
  G = null; sfx.end();
  const prev = p.best[key]?.score ?? null;
  const ms = !g.exam ? g.duration*1000 : g.words.length === g.exam.questions ?
    Math.ceil(g.lastKey-g.t0) : Math.min(Math.ceil(performance.now()-g.t0), (g.duration-r.miss)*1000);
  const entry = {score:r.score, acc:g.exam ? Math.floor(1000*r.correct/Math.max(1,r.correct+r.miss))/10 : Math.round(accuracy(r)*1000)/10,
    kps:Math.round(r.correct*10000/Math.max(1,ms))/10, date:d};
  const isNew = !g.exam && (prev == null || r.score > prev);
  // 早く終わる試験は、60秒の自己ベストやノーミス完走の回数と分ける。
  if (!g.exam) {
    const b = p.best[key] ||= {score:0, top:[]};
    if (r.score > b.score) b.score = r.score;
    b.top ||= [];
    b.top.push(entry); b.top.sort((a,b2) => b2.score-a.score); b.top = b.top.slice(0,5);
    if (r.miss === 0 && r.correct >= 30) p.perfect++;
  }
  p.enaga += r.score; p.plays++;
  if (r.maxStreak > p.streakMax) p.streakMax = r.maxStreak;
  if (r.score === 777) p.secret.lucky = true;
  if (Object.keys(r.typedKeys).filter(k => /^[a-z]$/.test(k)).length >= 26) p.secret.abc = true;
  if (!p.days[d]) {
    const y = new Date(); y.setDate(y.getDate() - 1); const yd = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
    p.dayStreak = p.lastDay === yd ? p.dayStreak + 1 : 1; p.days[d] = true; p.lastDay = d;
  }
  const dm = p.dayModes[d] ||= []; if (!dm.includes(g.mode.id)) dm.push(g.mode.id); if (dm.length >= 4) p.secret.allModes = true;
  for (const k of Object.keys(p.dayModes)) if (k !== d) delete p.dayModes[k];
  const got = checkTitles(p);
  if (g.exam) {
    g.result = {date:d, correct:r.correct, miss:r.miss, acc:entry.acc, done:g.words.length, ms};
    g.passed = recordExam(p,DATA.elem.words,g.exam,g.result);
  }
  g.after = rememberProgress(p,DATA.elem.words);
  save();
  R = {g, r, entry, isNew, prev, got, rank: rankOf(r.score)};
  resultAt = performance.now();
  go('result'); renderResult();
  if (g.exam) afterExam(g);
  else if (got.length) setTimeout(() => { if (scene === 'result' && R.g === g) sfx.fanfare(); }, 750);
}
function again() {
  const {g} = R;
  if (g.exam && g.passed) {
    S.last.stage = g.stage;
    S.last.mode = g.exam.unlock || g.mode.id;
  }
  startGame(g.onlyWeak,g.passed ? null : g.exam);
}
function gradeResult(g) {
  const {level,step,ready,exam} = g.after;
  if (g.exam) {
    const {done, ms, acc} = g.result, total = g.exam.questions;
    const heading = levelName(g.exam.level) + (g.passed ? ' 合格！' : ' もう少し！');
    const next = supportSeconds(P(),g.exam);
    const time = `打った時間 ${(ms/1000).toFixed(1)}秒 ＋ ミス ${g.result.miss}秒 ／ ${g.duration}秒`;
    const reason = g.passed ? `全${total}問　${medalNames[medal(acc)]}の認定証` :
      `${done} / ${total}問　あと${total-done}問で合格！`;
    const cheer = next ? `<strong class="cheer">シマエナガの応援！<br>次は ＋${next}秒（全${g.exam.seconds+next}秒）</strong>` : '';
    return `<div class="r-grade ${g.passed ? '' : 'retry'}"><b>${heading}</b><div>${reason}<br>${time}</div>${cheer}
      ${g.passed ? '<button class="btn small" id="reviewCert">認定証を見る</button>' : ''}</div>`;
  }
  const heading = (g.before.level > level ? levelName(g.before.level) + ' → ' : '') + levelName(level);
  const reason =
    ready ? `${levelName(exam.level)}の試験が受けられるよ！` :
    step ? `${goalName(step)} ${step.value}語　あと${step.goal-step.value}語で${levelName(level-1)}${level-1===exam.level ? 'の試験' : ''}` :
    'すべての試験に合格したよ！';
  return `<div class="r-grade"><b>${heading}</b>${reason}</div>`;
}
function showNewTitles(got) {
  const box = $('#newTitles');
  const bird = box.querySelector('canvas');
  drawEnaga(bird.getContext('2d'), 82, 98, 61, {mood:'happy', acc:'crown', flap:1});
  const detail = box.querySelector('.reward-detail'), equip = $('#rewardEquip');
  let index = 0;
  function show() {
    const t = got[index];
    detail.innerHTML = `${ttlHTML(t)}<div>${esc(t.cond)}</div>`;
    const on = P().equip === t.id;
    equip.setAttribute('aria-pressed', on);
    equip.textContent = on ? '✓ つけたよ' : '名前につける';
    if (got.length > 1) $('#rewardNext').textContent = `次を見る　${index + 1} / ${got.length} ›`;
  }
  equip.onclick = () => { equipTitle(got[index].id); show(); };
  if (got.length > 1) $('#rewardNext').onclick = () => { index = (index + 1) % got.length; show(); };
  show();
}
function renderResult() {
  const {g, r, entry, isNew, prev, got, rank} = R, p = P();
  const nr = nextRank(r.score), near = nearest(TITLES, titleCtx(p), p.titles, 1);
  const good = g.words.filter(x => x.clean), bad = g.words.filter(x => !x.clean).sort((a, b) => (b.missAt.length + b.told.length) - (a.missAt.length + a.told.length));
  const wl = x => `<div class="wl"><button class="wsay" data-say="${esc(x.w.w)}" title="おすと 発音"><span class="w">${[...x.w.w].map((ch, i) => x.missAt.includes(i) || x.told.includes(i) ? `<span class="x">${esc(ch)}</span>` : esc(ch)).join('')}</span><span class="j">${esc(x.w.ja)}</span></button><button class="slow" data-slow="${esc(x.w.w)}" title="ゆっくり">ゆっくり</button></div>`;
  // 時間切れの単語もミスを見直せるようにする。クリア数には含めない。
  if (g.exam && !g.passed && !g.hold && g.cur.missAt.size) {
    bad.push({w:g.cur.w, missAt:[...g.cur.missAt], told:[...g.cur.told]});
  }
  const wk = weakKeys(r, 2);
  $('#result').innerHTML = `<div class="rp panel">
    <div class="rhead">
      <div class="rscore">${r.score.toLocaleString()}<small> 羽</small></div>
      ${g.exam ? `<div><div class="rnew">${levelName(g.exam.level)}の試験</div>
        <div class="sub">${g.mode.name} ・ 正しく${r.correct}打</div></div>` : `<div class="rrank">${rank || '-'}</div>
      <div><div class="rnew">${isNew ? (prev == null ? '初めての記録！' : '新しいベスト記録！') : `ベスト ${prev.toLocaleString()}羽`}</div>
        <div class="sub">${nr ? `次の ${nr.rank} まであと ${nr.need}羽` : '最高ランク！'}・${g.mode.name}</div></div>`}
      <div style="flex:1"></div>
      <div class="rbtns"><button class="btn primary" id="rAgain">${g.passed ? '練習する' : 'もう一回'} <span class="kbd">Space</span></button><button class="btn" id="rRanking">ランキング</button><button class="btn" id="rTitle">タイトルへ <span class="kbd">Esc</span></button></div>
    </div>
    ${gradeResult(g)}
    <div class="stats">
      <div><ruby>正確<rt>せいかく</rt></ruby>さ<b>${entry.acc}%</b></div><div>1秒に<b>${entry.kps}打</b></div><div>最高連続<b>${r.maxStreak}</b></div>
      <div>ミス<b>${r.miss}</b>${wk.length ? `<i>苦手 ${wk.map(x => esc(x.k)).join(' ')}</i>` : ''}</div>
    </div>
    <div class="cols">
      <div class="col good"><h3>上手に打てた ${good.length}語</h3>${good.map(wl).join('') || '<div class="legend">ミスなしで打てた単語がここに出るよ</div>'}</div>
      <div class="col bad"><h3>ミスした ${bad.length}語</h3>${bad.map(wl).join('') || '<div class="legend">ミスした単語はないよ！</div>'}</div>
    </div>
    ${got.length ? `<div class="newT" id="newTitles">
        <canvas width="196" height="180" aria-hidden="true"></canvas>
        <div class="reward-main"><b>新しい${TITLE_LABEL}を${got.length}こゲット！</b>
        <div class="reward-detail" aria-live="polite"></div></div>
        <div class="reward-actions"><button class="btn small primary" id="rewardEquip"></button>
          ${got.length > 1 ? '<button class="btn small" id="rewardNext"></button>' : ''}</div>
      </div>`
      : near.length ? near.map(n => `<div class="next">${ttlHTML(n.t, 'font-size:14px')} まで あと <b>${n.left.toLocaleString()}</b>${n.unit}<div class="bar"><i style="width:${Math.round(n.ratio * 100)}%"></i></div></div>`).join('') : ''}
  </div>`;
  document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
  document.querySelectorAll('[data-slow]').forEach(b => b.onclick = () => say(b.dataset.slow, true));
  $('#rAgain').onclick = again;
  if (got.length) showNewTitles(got);
  if (g.passed) $('#reviewCert').onclick = () => certificate(g.exam,true);
  $('#rRanking').onclick = openRanking;
  $('#rTitle').onclick = () => { go('title'); renderTitle(); };
}

// ---------- ランキング ----------
let rankingFrom = 'title';
function rankingRows(players, valueOf, unit) {
  const rows = players.map(([name, player]) => ({name, value: valueOf(player) || 0, icon:avatar(player)}));
  rows.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'ja'));
  let rank = 0;
  return rows.map(({name, value, icon}, index) => {
    if (value !== rows[index - 1]?.value) rank = index + 1;
    const self = name === S.last.name;
    return `<li${self ? ' class="rank-self"' : ''}>
      <span class="rank-place${value > 0 && rank === 1 ? ' first' : ''}">${value > 0 ? `${rank}位` : '―'}</span>
      <span class="rank-player">${icon ? birdHTML(icon) : ''}<span title="${esc(name)}">${esc(name)}</span>${self ? '<small>自分</small>' : ''}</span>
      ${value > 0 ? `<strong class="rank-value">${value.toLocaleString('ja-JP')} ${unit}</strong>` : '<span class="rank-value pending">まだ</span>'}
    </li>`;
  }).join('');
}
function openRanking() {
  if(scene!=='ranking') rankingFrom = scene;
  go('ranking');
  // 旧版が作った、誰も遊んでいないゲストの記録は表示しない。
  const players = Object.entries(S.players).filter(([name, p]) => name !== 'ゲスト' || p.plays > 0 || S.last.name === name);
  const learned = p => learnedCount(p.words || {}, ALL_WORDS);
  const showLearned = players.some(([, p]) => learned(p) > 0);
  const card = (heading, description, rows, headingHtml = heading) => `<section class="rank-card"><div class="rank-card-head"><div>
    <h3>${headingHtml}</h3><p class="legend">${description}</p>
    </div></div>${rows ? `<ol class="rank-list" aria-label="${heading}">${rows}</ol>` :
      `<div class="rank-goal"><canvas width="224" height="160" aria-hidden="true"></canvas>
        <b>最初の1語にチャレンジ！</b>同じ単語を3回続けてミスなく打とう</div>`}</section>`;
  $('#ranking').innerHTML = `<div class="full panel">
    <div class="rank-head"><div><h2 tabindex="-1">みんなのランキング</h2><p class="legend">${saveStore.config?'家族の共有記録':'このブラウザーに残っている記録'}</p></div>
    <button class="btn small" id="rankBack">もどる <span class="kbd">Esc</span></button></div>
    ${players.length ? `<div class="rank-grid">
      <section class="rank-card score">
        <div class="rank-card-head"><div><h3>ベストスコア</h3><p class="legend">1回で集めた数</p></div>
          <div class="rank-filters">
            <label>ステージ<select id="rankStage">${STAGES.map(st => `<option value="${st.id}"${st.id === S.last.stage ? ' selected' : ''}>${st.name}</option>`).join('')}</select></label>
            <label>モード<select id="rankMode">${MODES.map(m => `<option value="${m.id}"${m.id === S.last.mode ? ' selected' : ''}>${m.name}</option>`).join('')}</select></label>
          </div>
        </div>
        <ol class="rank-list" id="rankScores" aria-label="ベストスコア" aria-live="polite"></ol>
      </section>
      ${card('ミスなし連続', 'ミスせず続けて打てた最高の数', rankingRows(players, p => p.streakMax, '打'))}
      ${card('上手な単語', '単語帳で「上手」の単語（全ステージ）', rankingRows(players, p => bookWordsByStatus(p.words || {}, ALL_WORDS, 'good').length, '語'))}
      ${card('シマエナガの合計', '今まで集めたシマエナガ', rankingRows(players, p => p.enaga, '羽'))}
      ${card('称号', `今の${TITLES.length}このうち、取った数`, rankingRows(players, titleCount, 'こ'), TITLE_LABEL)}
      ${card('覚えた単語', '「日本語だけ」で最近3回ミスなし', showLearned && rankingRows(players, learned, '語'))}
    </div>` : '<p class="rank-empty">名前を入れて遊ぶと、ここに記録が出るよ。</p>'}
  </div>`;
  $('#rankBack').onclick = closeRanking;
  paintBirds($('#ranking'));
  const bird = $('#ranking .rank-goal canvas');
  if (bird) drawEnaga(bird.getContext('2d'), 112, 80, 57, {mood: 'happy', label: 'A'});
  $('#ranking h2').focus();
  if (players.length) {
    const stage = $('#rankStage'), mode = $('#rankMode'), scores = $('#rankScores');
    const updateScores = () => {
      const key = recKey(stage.value, mode.value);
      scores.innerHTML = rankingRows(players, p => p.best?.[key]?.score, '羽');
      paintBirds(scores);
    };
    stage.onchange = mode.onchange = updateScores;
    updateScores();
  }
}
function closeRanking() {
  go(rankingFrom);
  $(rankingFrom === 'result' ? '#rAgain' : '#startBtn').focus();
}

// ---------- たんご帳 ----------
let bookTheme = 'all';
const bookWordsByStatus = (rec, words, status) => words.filter(w => overall(rec[w.w.toLowerCase()]) === status);
function openBook() { if (needName()) return; go('book'); renderBook(); }
function themeComplete(p, theme, mode) {
  const list = THEME_WORDS[theme];
  return list?.length && list.every(w => statusOf(p.words[w.w.toLowerCase()], mode) === 'good');
}
function themeMark(p, theme) {
  if (S.last.stage !== 'elem') return '';
  return ['see','jp'].map(mode => {
    const key = `${theme}_${mode}`;
    if (!p.titles[`th_${key}`] && !p.themeMarks?.[key] && !themeComplete(p,theme,mode)) return '';
    const label = modeById(mode).name + 'で全部上手！';
    return `<span class="theme-star ${mode}" title="${label}" aria-label="${label}">★</span>`;
  }).join('');
}
function renderBook() {
  const themes = DATA[S.last.stage].themes; if (!themes[bookTheme]) bookTheme = 'all';
  const p = P(), W = words().filter(w => bookTheme === 'all' || w.t === bookTheme);
  const seen = W.filter(w => p.words[w.w.toLowerCase()]);
  const by = status => bookWordsByStatus(p.words, seen, status);
  const marks = w => { const e = p.words[w.w.toLowerCase()]; return `<span class="marks">${MODES.map(m => `<i data-status="${statusOf(e, m.id)}" title="${m.name}">${m.short}</i>`).join('')}</span>`; };
  const item = w => `<div class="wl"><span class="w">${esc(w.w)}</span><span class="j">${esc(w.ja)}</span>${marks(w)}<button data-say="${esc(w.w)}">▶</button></div>`;
  const mode = modeById(S.last.mode), weakN = weakWords(p.words, words(), mode.id).length;
  $('#book').innerHTML = `<div class="full panel">
    <div class="row"><h2>${esc(S.last.name)} の単語帳 <small>${STAGES.find(s => s.id === S.last.stage).name}</small></h2><span class="legend">打った <b>${seen.length}</b> / ${W.length}語 ・ 上手 <b>${by('good').length}</b>語${learnedCount(p.words, W) ? ` ・ 覚えた（日本語だけで上手） <b>${learnedCount(p.words, W)}</b>語` : ''}</span>
      <div style="flex:1"></div>
      <button class="btn small primary" id="weakGo" ${weakN ? '' : 'disabled'}>苦手な単語の練習（${mode.name}・${weakN}語）</button>
      <button class="btn small" id="bBack">もどる <span class="kbd">Esc</span></button></div>
    <div class="row"><button class="chip small ${bookTheme === 'all' ? 'sel' : ''}" data-th="all">全部</button>${Object.entries(themes).map(([k, v]) => `<button class="chip ${bookTheme === k ? 'sel' : ''}" data-th="${k}" style="font-size:14px;padding:3px 10px">${v}${themeMark(p,k)}</button>`).join('')}</div>
    <div class="legend">印：<span class="marks"><i data-status="good">見</i></span> 上手　<span class="marks"><i data-status="practice">見</i></span> 練習中　<span class="marks"><i data-status="weak">見</i></span> 苦手　（見＝見て打つ　聞＝聞いて打つ　声＝声だけ　日＝日本語だけ）${S.last.stage === 'elem' ? '　全部上手にしたテーマ　<span class="theme-star see">★</span>見　<span class="theme-star jp">★</span>日' : ''}</div>
    <div class="bookcols">
      <div class="col good"><h3>上手 ${by('good').length}語</h3><div class="list">${by('good').map(item).join('')}</div></div>
      <div class="col mid"><h3>練習中 ${by('practice').length}語</h3><div class="list">${by('practice').map(item).join('')}</div></div>
      <div class="col bad"><h3>苦手 ${by('weak').length}語</h3><div class="list">${by('weak').map(item).join('')}</div></div>
    </div></div>`;
  document.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { bookTheme = b.dataset.th; renderBook(); });
  document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
  $('#bBack').onclick = () => { go('title'); renderTitle(); };
  $('#weakGo').onclick = () => startGame(true);
}

// ---------- しょうごう ----------
// 同じ系列の称号は、取ったものと次の2つを表示する。
function visibleTitles(L, p) {
  const left = {};
  return L.filter(t => { if (p.titles[t.id] || t.secret) return true; const k = seriesOf(t); left[k] = (left[k] || 0) + 1; return left[k] <= 2; });
}
function openTitles() {
  if (needName()) return;
  go('titles');
  const p = P(), saved = p.titles;
  const recent = (a, b) => saved[b.id] - saved[a.id];
  const taken = TITLES.filter(t => saved[t.id]).sort(recent);
  const legacy = LEGACY.filter(t => saved[t.id]).sort(recent);
  const fresh = new Set(taken.filter(t => !p.tSeen[t.id]).map(t => t.id));
  const card = t => {
    if (!saved[t.id] && t.secret) return `<div class="tcard lock"><span class="ttl"><span class="en">？？？</span><span class="ja">ひみつの${TITLE_LABEL}</span></span><small>ヒント　${esc(t.hint)}</small></div>`;
    const body = `${ttlHTML(t)}<small>${esc(t.cond)}</small>`;
    if (!saved[t.id]) return `<div class="tcard lock">${body}</div>`;
    const date = new Date(saved[t.id]).toLocaleDateString('ja-JP');
    return `<button class="tcard" data-eq="${t.id}" aria-pressed="${p.equip === t.id}">
      ${fresh.has(t.id) ? '<em class="newbadge">NEW</em>' : ''}${body}
      <small class="tdate">${date}</small></button>`;
  };
  const grid = (heading, items) => items.length ? `<h3>${heading} <small>${items.length}こ</small></h3><div class="tgrid">${items.map(card).join('')}</div>` : '';
  $('#titles').innerHTML = `<div class="full panel">
    <div class="row"><h2>${esc(S.last.name)} の${TITLE_LABEL}　${taken.length} / ${TITLES.length}</h2>
      <span class="legend">選ぶと名前の前につくよ。もう一度選ぶと外せるよ</span>
      <div style="flex:1"></div>
      ${legacy.length ? '<button class="btn small" id="tLegacy"></button>' : ''}
      <button class="btn small" id="tBack">もどる <span class="kbd">Esc</span></button></div>
    <div class="tscroll"></div></div>`;
  const list = $('#titles .tscroll'), toggle = $('#tLegacy');
  function display(old) {
    if (toggle) toggle.textContent = old ? '今の称号を見る' : `前の称号（${legacy.length}こ）`;
    if (old) {
      list.innerHTML = `<p class="legend">前に取った称号も名前につけられるよ。ランキングの数には入りません。</p>${grid('前の称号', legacy)}`;
    } else {
      list.innerHTML = grid('新しく取った称号', taken.filter(t => fresh.has(t.id))) +
        grid('今までに取った称号', taken.filter(t => !fresh.has(t.id))) +
        (taken.length < TITLES.length ? '<h3 class="upcoming">次にねらえる称号</h3>' : '') +
        GROUPS.map(g => {
          const group = TITLES.filter(t => t.grp === g);
          const next = visibleTitles(group, p).filter(t => !saved[t.id]);
          return grid(g, next);
        }).join('');
    }
    list.scrollTop = 0;
    if (toggle) toggle.onclick = () => display(!old);
  }
  display(false);
  list.onclick = e => {
    const target = e.target.closest('[data-eq]');
    if (!target) return;
    equipTitle(target.dataset.eq);
    list.querySelectorAll('[data-eq]').forEach(el => el.setAttribute('aria-pressed', el.dataset.eq === p.equip));
  };
  $('#tBack').onclick = () => { go('title'); renderTitle(); };
  for (const id of fresh) p.tSeen[id] = true;
  save();
}

// ---------- キー ----------
addEventListener('pointerdown', e => {
  const picker = $('#namePicker[open]');
  if (picker && !picker.contains(e.target)) picker.open = false;
});
addEventListener('keydown', e => {
  if(!saveStore.canPlay || !$('#saveOverlay').hidden)return;
  if (scene === 'awards') {
    if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) closeAward(); }
    else bonusKey?.(e);
    return;
  }
  if (scene === 'play' && G) return playKey(e);
  if (e.key === ' ' && ['goRanking','rRanking','goAlbum','goExam','reviewCert'].includes(e.target.id)) return;
  if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'range') return;
  if (scene === 'title') { if (e.key === ' ') { e.preventDefault(); startGame(); } }
  else if (scene === 'result') {
    if (performance.now() - resultAt < 900) return;   // 打ちつづけて すぐ 再スタートしないように
    if (e.key === ' ') { e.preventDefault(); again(); }
    else if (e.key === 'Escape') { go('title'); renderTitle(); }
  } else if (scene === 'book' || scene === 'titles') { if (e.key === 'Escape') { go('title'); renderTitle(); } }
  else if (scene === 'ranking' && e.key === 'Escape') closeRanking();
});
addEventListener('compositionstart', () => { if (scene === 'play') $('#ime').classList.add('on'); });

// ---------- 描画（枝の シマエナガ団子） ----------
const cv = $('#cv'), cx = cv.getContext('2d');
cv.width = 2560; cv.height = 1440; cx.scale(2, 2);
const BR_Y = 560, BR_X0 = 70, BR_X1 = 1210, R0 = 24, LOOSE = 56, PACK = 38, GAP = 30;
let branches = [], front = null, flying = [], sparks = [], pops = [], levelFlash = 0, forestCounts = [];
function newBranch() { return {groups: [], cur: null}; }
function usedWidth(b) { return b.groups.reduce((s, g) => s + g.birds.length * PACK + GAP + 40, 0); }
// 新しい単語の 場所を 枝に とる。入らなければ 枝を 奥へ おくる
function frontPrepare(w) {
  const need = w.w.length * LOOSE + 40;
  if (BR_X0 + 30 + usedWidth(front) + need > BR_X1) { branches.push(front); front = newBranch(); front.slideAt = performance.now(); }
  const x0 = BR_X0 + 30 + usedWidth(front);
  front.cur = {w, x0, birds: [], packed: false};
}
function spawnBird(ch, i, got) {
  const g = front.cur, L = G.run.L;
  const acc = L >= 15 ? 'king' : L >= 10 ? 'crown' : L >= 6 ? 'scarf' : L >= 3 ? 'hat' : null;
  const tx = g.x0 + i * LOOSE + R0, ty = BR_Y - R0 * 1.12;
  const b = {ch, x: tx, y: ty, sx: tx + (Math.random() - .5) * 120, sy: 730, t0: performance.now(), chicks: Math.min(got - 1, 4), extra: got - 1, acc, ph: Math.random(), mood: 'normal'};
  g.birds.push(b);
  if (i === 0) b.outfit = G.exam?.outfit || guestBird(G.birds, G.words.length);
  // 1打で 何羽 来たかを 鳥の 上に 出す（レベルの数 ＝ 1打の 羽数）
  if (!G.exam && got > 0) pops.push({x: tx, y: ty - R0 * 1.5, t: performance.now() + 220, n: got});
  if (!G.exam) for (let k = 0; k < 6; k++) sparks.push({x: b.sx, y: 705, vx: (Math.random() - .5) * 160, vy: -Math.random() * 220, t: performance.now(), col: '#ffffff'});
}
function frontPack(w) {
  const g = front.cur; if (!g) return;
  g.packed = true; g.packAt = Math.max(performance.now(), ...g.birds.map(b => b.t0 + 320)); g.birds.forEach((b, i) => { b.px = g.x0 + i * PACK + R0; b.mood = 'happy'; });
  front.groups.push(g); front.cur = null;
}
function bumpOops() { const g = front.cur; if (!g) return; const b = g.birds.at(-1); if (b) { b.mood = 'oops'; b.oopsAt = performance.now(); } }
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
function birdPos(b, now) {
  const t = ease((now - b.t0) / 320);
  let x = b.sx + (b.x - b.sx) * t, y = b.sy + (b.y - b.sy) * t - Math.sin(Math.PI * t) * 90;
  if (b.px != null) { const pk = ease((now - (b.packAt || now)) / 260); x = b.x + (b.px - b.x) * pk; }
  return [x, y, t];
}
function drawGroup(g, now, isCur) {
  if (g.packed && g.packAt) g.birds.forEach(b => b.packAt ||= g.packAt);
  // ひな（文字なしの 小さな 鳥）は うしろに
  for (const b of g.birds) {
    const [x, y, t] = birdPos(b, now); if (t < 1) continue;
    for (let k = 0; k < b.chicks; k++) drawEnaga(cx, x - 12 + k * 8, y - R0 * .9 - k * 3, 9, {mood: 'happy', blink: blinkNow(now, b.ph + k)});
  }
  for (const b of g.birds) {
    const [x, y, t] = birdPos(b, now);
    const wob = g.packed && now >= g.packAt ? Math.sin((now - (g.packAt || 0)) / 70) * Math.max(0, 1 - (now - (g.packAt || 0)) / 600) * .12 : 0;
    const mood = b.mood === 'oops' && now - b.oopsAt > 500 ? 'normal' : b.mood;
    if (t < 1) { cx.globalAlpha = .4 + .6 * t; drawEnaga(cx, x, y, R0 * (.5 + .5 * t), {mood: 'normal', flap: Math.sin(now / 40), label: t > .6 ? b.ch : ''}); cx.globalAlpha = 1; }
    else {
      const opts = {mood, label:b.ch, acc:b.acc, squash:1+wob, blink:blinkNow(now,b.ph), t:now, labelColor:'#2a5ea8'};
      if (b.outfit) drawBadgeBird(cx, x, y, R0, b.outfit, opts);
      else drawEnaga(cx, x, y, R0, opts);
    }
  }
  if (g.packed) {
    // 意味の 札
    const x0 = g.x0, x1 = g.x0 + g.birds.length * PACK + R0, mx = (x0 + x1) / 2, a = ease((now - g.packAt) / 300);
    cx.save(); cx.globalAlpha = a; cx.font = 'bold 17px "BIZ UDPGothic","Meiryo",sans-serif'; cx.textAlign = 'center';
    const txt = g.w.ja, tw = Math.max(cx.measureText(txt).width + 18, 50);
    cx.strokeStyle = '#8b6a52'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(mx, BR_Y + 8); cx.lineTo(mx, BR_Y + 26); cx.stroke();
    cx.fillStyle = '#fff8e8'; rr(cx, mx - tw / 2, BR_Y + 26, tw, 30, 8); cx.fill(); cx.strokeStyle = '#c9a87c'; cx.stroke();
    cx.fillStyle = '#5a4630'; cx.fillText(txt, mx, BR_Y + 47); cx.restore();
  }
}
function drawBranch(b, now, depth, slideX = 0) {
  cx.save();
  const s = Math.pow(.62, depth), oy = -depth * 95;
  cx.translate(640 + slideX, BR_Y + oy); cx.scale(s, s); cx.translate(-640, -BR_Y);
  if (depth) cx.globalAlpha = Math.max(.25, 1 - depth * .28);
  snowyBranch(cx, BR_X0 - 40, BR_X1 + 40, BR_Y, 14);
  for (const g of b.groups) drawGroup(g, now, false);
  if (b.cur) drawGroup(b.cur, now, true);
  cx.restore();
}
// 試験では、打ち終わった単語ごとに枝に1羽ずつ並べる。
function drawExamBranch(g) {
  const count = g.exam.questions, step = 1100/count, r = Math.min(35,step*.38);
  snowyBranch(cx,70,1210,565,12);
  for (let i=0; i<count; i++) {
    const x = 90+step*(i+.5), y = 560-r*1.12+4*Math.sin(i*Math.PI/count);
    if (i<g.words.length) drawBadgeBird(cx,x,y,r,g.exam.outfit,{mood:'happy'});
    else {
      cx.beginPath(); cx.arc(x,y,r*.64,0,Math.PI*2);
      cx.fillStyle='#ffffffcf'; cx.fill();
      cx.lineWidth=2.5; cx.strokeStyle='#93acce'; cx.stroke();
    }
  }
}
function drawSky(now) {
  const g = cx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#7f97c9'); g.addColorStop(.5, '#c7cfe8'); g.addColorStop(.78, '#f6d9c8'); g.addColorStop(1, '#ffffff');
  cx.fillStyle = g; cx.fillRect(0, 0, 1280, 720);
  // とおくの 木
  for (let i = 0; i < 11; i++) {
    const x = i * 128 + 40, h = 150 + (i * 53 % 70), base = 640;
    cx.fillStyle = 'rgba(110,130,175,.28)'; cx.beginPath(); cx.moveTo(x, base - h); cx.lineTo(x + h * .32, base); cx.lineTo(x - h * .32, base); cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); cx.moveTo(x, base - h); cx.lineTo(x + h * .12, base - h * .7); cx.lineTo(x - h * .12, base - h * .7); cx.closePath(); cx.fill();
  }
  cx.fillStyle = '#fbfdff'; cx.beginPath(); cx.ellipse(320, 760, 760, 120, 0, 0, Math.PI * 2); cx.ellipse(1050, 770, 600, 120, 0, 0, Math.PI * 2); cx.fill();
  // 雪
  cx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 60; i++) { const x = (i * 97 + Math.sin(now / 1700 + i) * 20) % 1280, y = ((i * 61 + now * (.015 + (i % 5) * .004)) % 760) - 20; cx.beginPath(); cx.arc(x, y, 1.2 + (i % 3), 0, Math.PI * 2); cx.fill(); }
}
const digits = n => { const s = String(Math.max(0, n)).split('').map(Number); return s.map((d, i) => ({d, place: s.length - 1 - i})).filter(x => x.d); };
function drawForest(now) {
  // タイトル：位ごとの 大きな シマエナガ（1万・千・百・十・一）
  const accs = ['', 'scarf', 'crown', 'king', 'legend', 'legend', 'legend'], sizes = [14, 20, 28, 38, 50, 60, 70];
  snowyBranch(cx, 720, 1250, 600, 16);
  let x = 1225;
  const list = [];
  for (const {d, place} of [...forestCounts].reverse()) for (let k = 0; k < d; k++) list.push(place);
  list.sort((a, b) => b - a);
  x = 760;
  for (const pl of list) {
    const r = sizes[Math.min(pl, 6)];
    if (x + r > 1240) break;
    drawEnaga(cx, x + r, 600 - r * 1.12 - 4, r, {acc: accs[Math.min(pl, 6)] || null, blink: blinkNow(now, x / 97), t: now});
    x += r * 1.75;
  }
  if (!list.length) { cx.font = '20px "BIZ UDPGothic",sans-serif'; cx.fillStyle = '#4e6a92'; cx.textAlign = 'center'; cx.fillText('遊ぶとこの枝にシマエナガが集まるよ', 985, 520); }
}
let lastT = performance.now();
function frame(now) {
  lastT = now;
  drawSky(now);
  if (scene === 'play' || scene === 'result') {
    if (scene === 'play' && G.exam) drawExamBranch(G);
    else if (scene === 'play') {
      const back = branches.slice(-3);
      back.forEach((b, i) => drawBranch(b, now, back.length - i));
      const sl = front.slideAt ? (1 - ease((now - front.slideAt) / 450)) * 1300 : 0;
      drawBranch(front, now, 0, sl);
    } else {
      // 結果：60びょうで できた 枝を ぜんぶ 見わたす
      const all = [...branches, front].filter(b => b.groups.length);
      const rows = all.slice(-9), s = .38;
      rows.forEach((b, i) => {
        cx.save(); cx.translate(785, 110 + i * 64); cx.scale(s, s); cx.translate(-BR_X0 + 40, -BR_Y);
        snowyBranch(cx, BR_X0 - 40, BR_X1 + 40, BR_Y, 14);
        for (const g of b.groups) drawGroup(g, now, false);
        cx.restore();
      });
    }
    sparks = sparks.filter(p => { const a = (now - p.t) / 600; if (a >= 1) return false; p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 8; cx.globalAlpha = 1 - a; cx.fillStyle = p.col; cx.beginPath(); cx.arc(p.x, p.y, 3, 0, Math.PI * 2); cx.fill(); cx.globalAlpha = 1; return true; });
    if (scene === 'play') pops = pops.filter(p => {
      const a = (now - p.t) / 700; if (a >= 1) return false; if (a < 0) return true;
      const sl = front.slideAt ? (1 - ease((now - front.slideAt) / 450)) * 1300 : 0;
      cx.save(); cx.globalAlpha = a < .7 ? 1 : (1 - a) / .3; cx.font = `bold ${p.n > 1 ? 22 : 18}px "BIZ UDPGothic",sans-serif`; cx.textAlign = 'center';
      cx.lineWidth = 5; cx.strokeStyle = '#fff'; cx.fillStyle = p.n > 1 ? '#e0577a' : '#4e6a92';
      const y = p.y - ease(a) * 34, t = `+${p.n}`; cx.strokeText(t, p.x + sl, y); cx.fillText(t, p.x + sl, y); cx.restore(); return true;
    });
    if (scene === 'play' && !G.exam && now - levelFlash < 900) {
      const a = 1 - (now - levelFlash) / 900; cx.save(); cx.globalAlpha = a; cx.font = 'bold 46px "BIZ UDPGothic",sans-serif'; cx.textAlign = 'center';
      cx.fillStyle = '#f07a96'; cx.strokeStyle = '#fff'; cx.lineWidth = 8; const y = 420 - (1 - a) * 30;
      const t = G ? `LEVEL UP!  1打で ${G.run.L}羽` : 'LEVEL UP!'; cx.strokeText(t, 640, y); cx.fillText(t, 640, y); cx.restore();
    }
  } else if (scene === 'title') drawForest(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

$('#pQuit').onmousedown = e => { e.preventDefault(); G = null; go('title'); renderTitle(); };
// テスト用の のぞき口
window.__typing = {get S() { return S; }, get G() { return G; }, get scene() { return scene; }, TITLES, words};
renderTitle(); go('title');
saveStore.start({isIdle:()=>['title','ranking'].includes(scene) && $('#saveOverlay').hidden && document.activeElement?.id !== 'nameIn',
  onRemote:()=>{if(scene==='title'){Object.assign(snd,S.opt);renderTitle();}else if(scene==='ranking'){openRanking();}}});


