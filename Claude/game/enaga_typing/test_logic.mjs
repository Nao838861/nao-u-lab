// 得点・単語データ・たんご帳・しょうごう を ブラウザなしで 確かめる。使い方: node test_logic.mjs
import fs from 'node:fs';
import {simulate, newRun, hit, miss, xpNeed, rankOf, nextRank, inBonus} from './js/score.mjs';
import {record, statusOf, learnedCount, makePicker, weakWords} from './js/wordbook.mjs';
import {buildTitles, nearest} from './js/titles.mjs';
import {MODES, showJa, modeById} from './js/modes.mjs';

let fails = 0;
const ok = (c, label) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${label}`); if (!c) fails++; };

// ---- 得点（設計書の表を再現） ----
const tbl = [[30, 0, 69], [60, 0, 244], [90, 0, 493], [120, 0, 803], [180, 0, 1570], [30, 20, 60], [90, 20, 376], [120, 8, 370], [180, 8, 714]];
for (const [k, m, want] of tbl) ok(simulate(k, m).score === want, `試算 ${k}打/分 ミス${m || 'なし'} → ${want}（実際 ${simulate(k, m).score}）`);
ok(simulate(90).score > simulate(120, 8).score, '90打ノーミス が 120打8回に1回ミス に勝つ');
{
  const r = newRun(); for (let i = 0; i < 20; i++) hit(r);
  const sc = r.score, L = r.L; miss(r, 'a');
  ok(r.score === sc && r.L === L && r.streak === 0, 'ミスで スコアとレベルは へらず、連続だけ 0');
  ok(r.missKeys.a === 1, 'ミスしたキーを 数える');
  const r2 = newRun(); for (let i = 0; i < 7; i++) hit(r2); miss(r2); for (let i = 0; i < 5; i++) hit(r2); ok(r2.L === 2 && r2.xp === 0, 'Lv1→2 は 12経験値、あまりは 0');
  const r4 = newRun(); for (let i = 0; i < 12; i++) hit(r4); ok(r4.L === 2 && r4.xp === 5, '8打目からは 2経験値（12打で Lv2、あまり5）');
  const r3 = newRun(); for (let i = 0; i < 8; i++) hit(r3); ok(inBonus(r3), '8連続で ボーナス');
  ok(xpNeed(3) === 20, 'Lv3→4 は 20経験値');
}
ok(rankOf(29) === null && rankOf(30) === 'E' && rankOf(1600) === 'SSS', 'ランクの 境界');
ok(nextRank(100).rank === 'C' && nextRank(100).need === 20, 'つぎの ランクまで あと');

// ---- 単語データ（4ステージ） ----
const STAGES = ['elem', 'jh1', 'jh2', 'jh3'];
const DS = Object.fromEntries(STAGES.map(st => [st, JSON.parse(fs.readFileSync(new URL(`./data/words_${st}.json`, import.meta.url), 'utf8'))]));
const D = DS.elem, W = D.words, ALL = STAGES.flatMap(st => DS[st].words);
ok(W.length >= 300, `小学校ステージ ${W.length}語（300語いじょう）`);
for (const st of STAGES.slice(1)) ok(DS[st].words.length >= 280, `${DS[st].label}ステージ ${DS[st].words.length}語`);
for (const st of STAGES) {
  const jas = DS[st].words.map(w => w.ja), dupJa = jas.filter((j, i) => jas.indexOf(j) !== i);
  ok(!dupJa.length, `${DS[st].label}：日本語の 意味が かさならない ${dupJa.join(',')}`);
  ok(DS[st].words.every(w => w.ja && DS[st].themes[w.t]), `${DS[st].label}：全語に 意味と テーマが ある`);
}
const ws = ALL.map(w => w.w.toLowerCase()), dupW = ws.filter((w, i) => ws.indexOf(w) !== i);
ok(!dupW.length, `つづりが ステージを こえても かさならない（たんご帳は つづりで 記録） ${dupW.join(',')}`);
ok(ALL.every(w => /^[A-Za-z]+$/.test(w.w)), '英字だけ（スペース・記号なし）');
const HOM = ['bear', 'bee', 'red', 'blue', 'one', 'two', 'four', 'eight', 'sun', 'sea', 'see', 'eye', 'meat', 'write', 'buy', 'know', 'no', 'new', 'night', 'week', 'flower', 'hair', 'wait', 'plane',
  'son', 'right', 'hear', 'here', 'there', 'where', 'hour', 'road', 'meet', 'ate', 'made', 'knew', 'won', 'threw', 'wear', 'weak', 'peace', 'war', 'whole', 'seen', 'cell', 'knight', 'witch'];
ok(HOM.every(h => ALL.find(w => w.w.toLowerCase() === h)?.hom), '同じ音の 単語に 印が ある');
const audioMiss = ws.filter(w => !fs.existsSync(new URL(`./audio/normal/${w}.mp3`, import.meta.url)) || !fs.existsSync(new URL(`./audio/slow/${w}.mp3`, import.meta.url)));
ok(!audioMiss.length, `全語に 声（ふつう・ゆっくり）が ある ${audioMiss.slice(0, 10).join(',')}`);
// 声の 選び直しでも 2つの モデルが 聞き取れなかった語は、人の 耳で 確かめる（落とさずに 一覧だけ 出す）
const pickF = new URL('./tools/audio_pick.json', import.meta.url);
const picks = fs.existsSync(pickF) ? Object.entries(JSON.parse(fs.readFileSync(pickF, 'utf8'))) : [];
ok(picks.every(([, v]) => !v.voice || v.voice === 'af_heart'), '発音を 選び直した 語も 同じ af_heart の 声');
const byEar = new Set(picks.filter(([, v]) => !v.voice || v.needs_review).map(([k]) => k));
// 聞き取りモデルは 同じ 音でも 回によって ゆれるので、small.en と medium.en の 両方が 外した 語だけを 問題にする
{
  const load = f => { const u = new URL(`./tools/audio_check_${f}.json`, import.meta.url); return fs.existsSync(u) ? JSON.parse(fs.readFileSync(u, 'utf8')) : null; };
  const rs = ['normal', 'normal_medium'].map(load).filter(Boolean);
  if (!rs.length) console.log('skip 聞き取り結果が ない。tools/check_audio.py');
  else {
    const heard = k => rs.map(r => r[k]?.heard).join('／');
    const bad = ALL.filter(w => !w.hom && rs.every(r => !r[w.w.toLowerCase()]?.ok));
    const fail = bad.filter(w => !byEar.has(w.w.toLowerCase())).map(w => `${w.w}→${heard(w.w.toLowerCase())}`);
    ok(!fail.length, `Whisper（${rs.length}つの モデルの どれかで）同じ単語に 聞こえる（同音語は のぞく） ${fail.join(' ')}`);
    const ear = bad.filter(w => byEar.has(w.w.toLowerCase())).map(w => `${w.w}→${heard(w.w.toLowerCase())}`);
    if (ear.length) console.log(`note 耳で 確かめる語 ${ear.length}語: ${ear.join(' ')}`);
  }
}

// ---- モード ----
ok(MODES.length === 4 && MODES.map(m => m.id).join() === 'see,listen,voice,jp', '4つの モード');
ok(!modeById('voice').ja && showJa(modeById('voice'), {hom: true}) && !showJa(modeById('voice'), {}), '声だけ：同音語だけ 日本語を 出す');
ok(!modeById('jp').voice && modeById('jp').ja && !modeById('jp').en, '日本語だけ：英字と声を 出さない');

// ---- たんご帳 ----
{
  const rec = {};
  record(rec, 'apple', 'see', 1); record(rec, 'apple', 'see', 1);
  ok(statusOf(rec.apple, 'see') === 'practice', '2回 ミスなしは まだ れんしゅう中');
  record(rec, 'apple', 'see', 1); ok(statusOf(rec.apple, 'see') === 'good', '3回 つづけて ミスなしで じょうず');
  ok(statusOf(rec.apple, 'jp') === 'new', 'モードごとに べつ');
  record(rec, 'dog', 'jp', 0); record(rec, 'dog', 'jp', 0); ok(statusOf(rec.dog, 'jp') === 'weak', '3回中 2回 ミスで にがて');
  record(rec, 'dog', 'jp', 1); record(rec, 'dog', 'jp', 1); const r = record(rec, 'dog', 'jp', 1);
  ok(r.comeback && statusOf(rec.dog, 'jp') === 'good', 'にがて → じょうず で ふっかつ');
  ok(learnedCount(rec, [{w: 'dog'}, {w: 'apple'}]) === 1, '日本語だけで じょうず＝おぼえた');
  for (let i = 0; i < 8; i++) record(rec, 'cat', 'see', i % 2);
  ok(rec.cat.m.see.length === 5, '直近 5回だけ のこす');
  // 出題：直近10語を くりかえさない、にがては 2割まで
  const words = W.slice(0, 60), rec2 = {};
  for (const w of words.slice(0, 5)) { record(rec2, w.w, 'see', 0); record(rec2, w.w, 'see', 0); }
  const pick = makePicker(words, {rec: rec2, modeId: 'see'}); const seq = Array.from({length: 2000}, () => pick().w);
  let rep = 0; seq.forEach((w, i) => { if (seq.slice(Math.max(0, i - 10), i).includes(w)) { if (!rep) console.log('  くりかえし', i, w, seq.slice(Math.max(0, i - 10), i + 1).join(' ')); rep++; } });
  ok(rep === 0, '直近 10語は くりかえさない');
  const weakShare = seq.filter(w => words.slice(0, 5).some(x => x.w === w)).length / seq.length;
  ok(weakShare > .12 && weakShare < .3, `にがての 単語は 少し 多めに（${(weakShare * 100).toFixed(0)}%）`);
  const wp = makePicker(words, {rec: rec2, modeId: 'see', onlyWeak: true}); const s2 = Array.from({length: 50}, () => wp().w);
  ok(s2.every(w => words.slice(0, 5).some(x => x.w === w)), 'にがて れんしゅうは にがての 単語だけ');
}

// ---- しょうごう ----
{
  const T = buildTitles(D.themes, STAGES.map(st => [st, DS[st].label]));
  ok(T.every(t => t.en && t.kana && t.ja && t.cond), `全 ${T.length}こに 英語名・読み・日本語名・条件`);
  ok(new Set(T.map(t => t.id)).size === T.length, 'しょうごうの id が かさならない');
  ok(T.filter(t => t.secret).every(t => t.hint), 'ひみつの しょうごうには ヒント');
  const secretShare = T.filter(t => t.secret).length / T.length; ok(secretShare <= .1, `ひみつは 1わり いか（${(secretShare * 100).toFixed(0)}%）`);
  const base = {rank: {see: -1, listen: -1, voice: -1, jp: -1}, theme: {}, themeProg: {animal: {see: {good: 30, total: 33}, jp: {good: 1, total: 33}}},
    learned: 8, listenGood: 0, voiceGood: 0, comeback: 0, streakMax: 25, perfect: 0, enaga: 900, days: 2, dayStreak: 2, plays: 3, secret: {}};
  const gotNow = Object.fromEntries(T.filter(t => t.test(base)).map(t => [t.id, 1]));
  ok(gotNow.lr1 && !gotNow.lr10 && gotNow.sk10 && !gotNow.sk30, 'おぼえた・れんぞくの 境界');
  const c2 = {...base, rank: {...base.rank, see: 4}}; const g2 = T.filter(t => t.test(c2)).map(t => t.id);
  ok(g2.includes('r_see_A') && !g2.includes('r_see_AA') && !g2.includes('r_listen_E'), 'ランク称号は モードごと');
  const nr = nearest(T, base, gotNow);
  ok(nr.length === 2 && nr[0].ratio >= nr[1].ratio, `つぎは〜まで：近い 2つ（${nr.map(n => `${n.t.en} あと${n.left}${n.unit}`).join('、')}）`);
  ok(nr.some(n => n.t.id === 'e1000' && n.left === 100) || nr.some(n => n.t.id === 'th_animal_see' && n.left === 3), 'つぎは〜までの 数が あう');
  const cs = {...base, stage: {jh1: {learned: 158, total: 317}}};
  const gs = T.filter(t => t.test(cs)).map(t => t.id);
  ok(!gs.includes('st_jh1_half') && T.find(t => t.id === 'st_jh1_half').test({...cs, stage: {jh1: {learned: 159, total: 317}}}) && !gs.includes('st_elem_half'), 'ステージの しょうごう：半分の 境界、ステージごと');
  const ns = nearest(T, {...cs, enaga: 0, streakMax: 0, learned: 0, themeProg: {}}, {}, 9);
  ok(ns.some(n => n.t.id === 'st_jh1_half' && n.left === 1), 'つぎは〜まで に ステージの しょうごうも 出る');
}

console.log(fails ? `\n${fails}件 失敗` : '\nぜんぶ ok');
process.exit(fails ? 1 : 0);
