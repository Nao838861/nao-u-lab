import {EXAMS, earned, levelName, avatar, medal, medalNames} from './grades.mjs?v=cheer1';
import {portrait} from './badges.js';
import {modeById} from './modes.mjs';

export const birdHTML = e => `<canvas class="portrait" data-outfit="${e.outfit}" width="320" height="320" role="img" aria-label="${e.name}"></canvas>`;
export function paintBirds(root) {
  for (const canvas of root.querySelectorAll('[data-outfit]')) portrait(canvas, canvas.dataset.outfit);
}
export const certLabel = '<ruby>認定証<rt>にんていしょう</rt></ruby>';

export function showAlbum(root, p, next, open, close) {
  const total = earned(p).length;
  root.innerHTML = `<div class="panel full album">
    <div class="rank-head"><h2>わたしの${certLabel}　<span>${total} / ${EXAMS.length} 枚</span></h2>
      <span>鳥をえらぶと、ランキングで名前の横に出るよ</span>
      <button class="btn small" id="albumBack">もどる <span class="kbd">Esc</span></button></div>
    <div class="collection">${EXAMS.map(e => {
      const has = p.certificates?.[e.level], current = e === next;
      return `<button class="stamp ${has ? 'won '+medal(has.acc) : current ? 'soon' : ''}" data-cert="${e.level}" ${has ? '' : 'disabled'}>
        <b>${levelName(e.level)}</b>
        ${has || current ? birdHTML(e) : '<span class="unknown">？</span>'}
        <small>${has ? medalNames[medal(has.acc)]+' ・ '+e.name : current ? '次の試験' : modeById(e.mode).name}</small>
        ${avatar(p) === e ? '<em>使用中</em>' : ''}
      </button>`;
    }).join('')}<button class="stamp history" id="examLog">試験の記録<small>各級の最近5回</small></button></div>
  </div>`;
  paintBirds(root);
  root.querySelectorAll('[data-cert]').forEach(b => b.onclick = () => open(EXAMS.find(e => e.level === +b.dataset.cert)));
  root.querySelector('#albumBack').onclick = close;
  root.querySelector('#examLog').onclick = () => showHistory(root,p,() => showAlbum(root,p,next,open,close));
  root.querySelector('#albumBack').focus();
}

function showHistory(root,p,back) {
  const sections = EXAMS.slice().reverse().map(e => {
    const attempts = p.examHistory?.[e.level];
    if (!attempts?.length) return '';
    return `<h3>${levelName(e.level)}　${modeById(e.mode).name}</h3>
      ${attempts.map(a => {
        const total = a.total ?? e.legacyQuestions;
        const time = a.seconds ? `${(a.ms/1000).toFixed(1)}秒 ＋ ミス${a.miss}秒 ／ ${a.seconds}秒` : `${(a.ms/1000).toFixed(1)}秒`;
        return `<div class="attempt"><span></span><b>${a.done} / ${total}問</b>
          <span>${time}${a.support ? '（応援＋'+a.support+'秒）' : ''}</span><span>正確さ ${a.acc}%</span>
          <strong>${a.passed ? '合格　'+medalNames[medal(a.acc)] : 'あと'+(total-a.done)+'問'}</strong></div>`;
      }).join('')}`;
  }).join('');
  root.innerHTML = `<div class="panel full album"><div class="rank-head"><h2>試験の記録</h2>
    <span>各級の最近5回を新しい順に表示</span><button class="btn small" id="logBack">もどる <span class="kbd">Esc</span></button></div>
    <div class="exam-history">${sections || '最初の試験を受けると、ここに記録が出るよ。'}</div></div>`;
  const attempts = EXAMS.slice().reverse().flatMap(e => p.examHistory?.[e.level] || []);
  root.querySelectorAll('.attempt span:first-child').forEach((el,i) => el.textContent = attempts[i].date);
  root.querySelector('#logBack').onclick = back;
  root.querySelector('#logBack').focus();
}

export function showCertificate(root, playerName, p, exam, save, close, fresh, retry) {
  const info = p.certificates?.[exam.level];
  if (!info) return;
  const color = medal(info.acc);
  const latest = p.examHistory?.[exam.level]?.[0];
  root.innerHTML = `<div class="paper ${color}">
    <header>✦　シマエナガの英語タイピング　✦</header>
    <h2>${medalNames[color]}の${certLabel}</h2>
    <div class="paper-body">
      <div class="medallion">${birdHTML(exam)}<b>${exam.name}</b></div>
      <div><div class="recipient"><strong></strong> さん</div>
        <div class="seal">${levelName(exam.level)} <span>合格</span></div>
        <div class="record">${modeById(exam.mode).name}　正しく <b>${info.correct}打</b>　正確さ <b>${info.acc}%</b></div>
        <div class="date"></div>
      </div>
    </div>
    <p>${fresh && latest && latest.acc < info.acc ? `今回は${medalNames[medal(latest.acc)]}（${latest.acc}%）。一番よい記録を残したよ！` :
      exam.unlock ? '「' + modeById(exam.unlock).name + '」で遊べるようになったよ！' : '「' + exam.name + '」のシマエナガが、時々遊びに来るよ！'}</p>
    <div class="paper-actions"><button class="btn" id="setAvatar"></button>
      <button class="btn" id="retryExam">もう一度受ける</button>
      <button class="btn primary" id="certBack">${fresh ? '結果を見る' : '一覧へ'} <span class="kbd">Esc</span></button>
    </div></div>`;
  paintBirds(root);
  root.querySelector('.recipient strong').textContent = playerName;
  root.querySelector('.date').textContent = info.date.replace(/^(\d+)-(\d+)-(\d+)$/, '$1年$2月$3日');
  const button = root.querySelector('#setAvatar');
  const update = () => {
    const active = avatar(p) === exam;
    button.textContent = active ? 'アイコンを外す' : 'この鳥をアイコンにする';
    button.setAttribute('aria-pressed',active);
  };
  button.onclick = () => {
    p.avatar = avatar(p) === exam ? null : exam.outfit;
    save();
    update();
  };
  update();
  root.querySelector('#retryExam').onclick = retry;
  root.querySelector('#certBack').onclick = close;
  root.querySelector('#certBack').focus();
}


const questions = {
  good: '得意な単語がやってきたよ！', retry: '前に苦手だった単語にチャレンジ！',
  old: '久しぶりの単語だよ！', gold: '金の単語を見つけたよ！', first: '初めて「上手」になった単語だよ！'
};

// ここではプレイの時計、得点、単語帳には触れない。
export function showBonus(root, exam, q, say, close) {
  const mode = modeById(q.mode), w = q.word;
  let pos = 0, hint = false;
  root.innerHTML = `<div class="panel bonus-word">
    <header>${levelName(exam.level)}　おまけの1問</header>
    <h2>${questions[q.kind] || '「' + mode.name + '」を体験してみよう！'}</h2>
    <p>時間はたっぷり。まちがえても合格には関係ないよ。</p>
    ${birdHTML(exam)}
    <div id="bonusWord" class="${q.kind === 'gold' ? 'gold' : ''}"></div>
    <div id="bonusJa"></div>
    <div class="row">
      <button class="btn small" id="bonusReplay">もう一度聞く</button>
      <button class="btn small" id="bonusHint">ヒント</button>
      <button class="btn primary" id="bonusEnd">スキップ</button>
    </div></div>`;
  paintBirds(root);
  const replay = root.querySelector('#bonusReplay'), help = root.querySelector('#bonusHint'), end = root.querySelector('#bonusEnd');
  const render = () => {
    const done = pos === w.w.length;
    const word = root.querySelector('#bonusWord');
    word.textContent = '';
    const typed = document.createElement('b');
    typed.textContent = w.w.slice(0,pos);
    word.append(typed, mode.en || hint ? w.w.slice(pos) : '_'.repeat(w.w.length-pos));
    root.querySelector('#bonusJa').textContent = done || mode.ja || w.hom ? w.ja : '';
    replay.hidden = !mode.voice && !done;
    help.hidden = mode.en || hint || done;
    if (done) {
      root.querySelector('h2').textContent = q.kind === 'retry' && !hint ? '上手になったね！' : '最後まで打てたね！';
      end.textContent = '次へ';
      if (!mode.voice) say(w.w);
    }
  };
  replay.onclick = () => say(w.w);
  help.onclick = () => { hint = true; render(); };
  end.onclick = close;
  end.focus();
  render();
  if (mode.voice) say(w.w);
  return e => {
    if (e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || !/^[a-z]$/i.test(e.key) || pos >= w.w.length) return;
    e.preventDefault();
    if (e.key.toLowerCase() === w.w[pos].toLowerCase()) pos++;
    else hint = true;
    render();
  };
}
