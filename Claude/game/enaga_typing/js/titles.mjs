// しょうごう。どれも 英語名（en）・読み（kana）・日本語名（ja）を持ち、いつも 2つを 並べて出す。
// test(c) の c は main.js の titleCtx() が作る集計：
//   rank { see/listen/voice/jp: ランク番号 0〜8, なしは -1 }, theme { テーマ: { see: bool, jp: bool } },
//   stage { elem/jh1/jh2/jh3: { learned, total } }, learned（日本語だけで じょうず、全ステージ）, listenGood, voiceGood, comeback, streakMax（1回の プレイ）, perfect, enaga, days, dayStreak, plays,
//   secret { wed, lucky, allModes, today, abc }
import {RANKS} from './score.mjs';

const T = (grp, id, en, kana, ja, cond, test, extra = {}) => ({grp, id, en, kana, ja, cond, test, ...extra});
const G_RANK = 'ランク', G_STAGE = 'ステージ', G_THEME = 'テーマ', G_LEARN = 'おぼえた', G_EAR = 'みみ', G_BACK = 'ふっかつ', G_STREAK = 'れんぞく',
  G_ENAGA = 'シマエナガ', G_DAY = 'まいにち', G_SECRET = 'ひみつ';

// モードごとに 別の生き物の列（E〜SSS）
const RANK_SERIES = {
  see: ['見て打つ', [['Egg', 'エッグ', 'たまご'], ['Chick', 'チック', 'ひよこ'], ['Sparrow', 'スパロウ', 'すずめ'], ['Swallow', 'スワロウ', 'つばめ'],
    ['Owl', 'アウル', 'ふくろう'], ['Hawk', 'ホーク', 'たか'], ['Eagle', 'イーグル', 'わし'], ['Phoenix', 'フェニックス', 'ふしちょう'], ['Star Bird', 'スター バード', 'ほしの とり']]],
  listen: ['聞いて打つ', [['Shell', 'シェル', 'かいがら'], ['Shrimp', 'シュリンプ', 'えび'], ['Crab', 'クラブ', 'かに'], ['Seal', 'シール', 'あざらし'],
    ['Penguin', 'ペンギン', 'ペンギン'], ['Dolphin', 'ドルフィン', 'いるか'], ['Shark', 'シャーク', 'さめ'], ['Whale', 'ホエール', 'くじら'], ['Sea King', 'シー キング', 'うみの 王さま']]],
  voice: ['声だけ', [['Mouse', 'マウス', 'ねずみ'], ['Rabbit', 'ラビット', 'うさぎ'], ['Fox', 'フォックス', 'きつね'], ['Deer', 'ディア', 'しか'],
    ['Wolf', 'ウルフ', 'おおかみ'], ['Bat', 'バット', 'こうもり'], ['Elephant', 'エレファント', 'ぞう'], ['Dragon', 'ドラゴン', 'ドラゴン'], ['Ear King', 'イヤー キング', 'みみの 王さま']]],
  jp: ['日本語だけ', [['Stardust', 'スターダスト', 'ほしくず'], ['Comet', 'コメット', 'すいせい'], ['Moon', 'ムーン', 'おつきさま'], ['Mars', 'マーズ', 'かせい'],
    ['Saturn', 'サターン', 'どせい'], ['Sun', 'サン', 'たいよう'], ['Galaxy', 'ギャラクシー', 'ぎんが'], ['Universe', 'ユニバース', 'うちゅう'], ['Word God', 'ワード ゴッド', 'ことばの かみさま']]],
};
const THEME_EN = {
  animal: ['Animal', 'アニマル', 'どうぶつ'], food: ['Food', 'フード', 'たべもの'], color: ['Color', 'カラー', 'いろ'], number: ['Number', 'ナンバー', 'かず'],
  day: ['Week', 'ウィーク', 'ようび'], month: ['Month', 'マンス', 'つき'], season: ['Weather', 'ウェザー', 'てんき'], nature: ['Nature', 'ネイチャー', 'しぜん'],
  body: ['Body', 'ボディ', 'からだ'], people: ['Family', 'ファミリー', 'かぞく'], school: ['School', 'スクール', 'がっこう'], sport: ['Sport', 'スポーツ', 'スポーツ'],
  job: ['Job', 'ジョブ', 'しごと'], place: ['Town', 'タウン', 'まち'], thing: ['Thing', 'シング', 'もの'], ride: ['Ride', 'ライド', 'のりもの'],
  clothes: ['Fashion', 'ファッション', 'おしゃれ'], verb: ['Action', 'アクション', 'うごき'], adj: ['Feeling', 'フィーリング', 'ようす'],
  time: ['Time', 'タイム', 'とき'], greet: ['Hello', 'ハロー', 'あいさつ'],
};

// ステージ：日本語だけで 半分 じょうず → ぜんぶ じょうず
const STAGE_EN = {
  elem: [['Elementary Star', 'エレメンタリー スター', '小学校の ほし'], ['Elementary Master', 'エレメンタリー マスター', '小学校 マスター']],
  jh1: [['Junior One Star', 'ジュニア ワン スター', '中1の ほし'], ['Junior One Master', 'ジュニア ワン マスター', '中1 マスター']],
  jh2: [['Junior Two Star', 'ジュニア ツー スター', '中2の ほし'], ['Junior Two Master', 'ジュニア ツー マスター', '中2 マスター']],
  jh3: [['Junior Three Star', 'ジュニア スリー スター', '中3の ほし'], ['English Graduate', 'イングリッシュ グラデュエイト', 'えいごの そつぎょうせい']],
};

export function buildTitles(themeLabels, stages = []) {
  const L = [];
  for (const [mode, [mname, names]] of Object.entries(RANK_SERIES))
    names.forEach(([en, kana, ja], i) => L.push(T(G_RANK, `r_${mode}_${RANKS[i][0]}`, en, kana, ja,
      `${mname}で ${RANKS[i][0]}ランク（${RANKS[i][1]}羽）`, c => (c.rank[mode] ?? -1) >= i, {sub: mname})));
  for (const [st, name] of stages) {
    const [half, all] = STAGE_EN[st] || [[name, name, name], [name, name, name]];
    L.push(T(G_STAGE, `st_${st}_half`, ...half, `${name}の 単語の 半分を 日本語だけで じょうずに`, c => !!c.stage?.[st] && c.stage[st].learned * 2 >= c.stage[st].total, {sub: name}));
    L.push(T(G_STAGE, `st_${st}_all`, ...all, `${name}の 単語を ぜんぶ 日本語だけで じょうずに`, c => !!c.stage?.[st] && c.stage[st].learned >= c.stage[st].total, {sub: name}));
  }
  for (const th of Object.keys(themeLabels)) {
    const [en, kana, ja] = THEME_EN[th] || [th, th, themeLabels[th]];
    L.push(T(G_THEME, `th_${th}_see`, `${en} Typer`, `${kana} タイパー`, `${ja} タイパー`,
      `「${themeLabels[th]}」の 単語を ぜんぶ 見て打つで じょうずに`, c => !!c.theme[th]?.see));
    L.push(T(G_THEME, `th_${th}_jp`, `${en} Master`, `${kana} マスター`, `${ja} マスター`,
      `「${themeLabels[th]}」の 単語を ぜんぶ 日本語だけで じょうずに`, c => !!c.theme[th]?.jp));
  }
  [[1, 'First Word', 'ファースト ワード', 'はじめての ことば'], [10, 'Word Hunter', 'ワード ハンター', 'ことば ハンター'],
    [30, 'Word Collector', 'ワード コレクター', 'ことば あつめの 名人'], [50, 'Word Hero', 'ワード ヒーロー', 'ことばの ヒーロー'],
    [100, 'Word Wizard', 'ワード ウィザード', 'ことばの まほうつかい'], [200, 'Word Champion', 'ワード チャンピオン', 'ことばの チャンピオン'],
    [300, 'Dictionary King', 'ディクショナリー キング', 'じしょの 王さま'], [400, 'Word Legend', 'ワード レジェンド', 'ことばの でんせつ'],
    [600, 'Word Sage', 'ワード セージ', 'ことばの けんじゃ'], [800, 'Word Emperor', 'ワード エンペラー', 'ことばの こうてい'],
    [1000, 'Living Dictionary', 'リビング ディクショナリー', 'あるく じしょ'], [1300, 'Word Universe', 'ワード ユニバース', 'ことばの うちゅう']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_LEARN, `lr${n}`, en, kana, ja, `日本語だけで ${n}語 じょうずに（＝おぼえた）`, c => c.learned >= n)));
  [[10, 'Good Listener', 'グッド リスナー', 'よく 聞く 子'], [50, 'Sound Catcher', 'サウンド キャッチャー', 'おとの キャッチャー'], [100, 'Listen Master', 'リッスン マスター', 'ききとり マスター']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_EAR, `ls${n}`, en, kana, ja, `聞いて打つで ${n}語 じょうずに`, c => c.listenGood >= n)));
  [[10, 'Good Ears', 'グッド イヤーズ', 'じごくみみ'], [50, 'Sharp Ears', 'シャープ イヤーズ', 'するどい みみ'], [100, 'Super Ears', 'スーパー イヤーズ', 'ちょうおんぱ みみ']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_EAR, `vo${n}`, en, kana, ja, `声だけで ${n}語 じょうずに`, c => c.voiceGood >= n)));
  [[1, 'Comeback Kid', 'カムバック キッド', 'まけない 子'], [10, 'Comeback Hero', 'カムバック ヒーロー', 'ふっかつの ゆうしゃ'], [50, 'Never Give Up', 'ネバー ギブ アップ', 'あきらめない 王さま']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_BACK, `cb${n}`, en, kana, ja, `「にがて」の 単語を ${n}語 「じょうず」に`, c => c.comeback >= n)));
  [[10, 'No Miss 10', 'ノーミス テン', 'ミスなし 10'], [30, 'No Miss 30', 'ノーミス サーティ', 'ミスなし 30'], [50, 'Steady Hands', 'ステディ ハンズ', 'ぶれない 手'],
    [100, 'Iron Fingers', 'アイアン フィンガーズ', 'てつの ゆび'], [150, 'Perfect Machine', 'パーフェクト マシーン', 'かんぺき マシーン']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_STREAK, `sk${n}`, en, kana, ja, `1回で ミスなしで ${n}打 つづける`, c => c.streakMax >= n)));
  L.push(T(G_STREAK, 'pf1', 'Perfect Run', 'パーフェクト ラン', 'かんぺきな 60びょう', '60秒 ミスなし（30打 いじょう）', c => c.perfect >= 1));
  L.push(T(G_STREAK, 'pf10', 'Perfect Star', 'パーフェクト スター', 'かんぺきの 星', '60秒 ミスなしを 10回', c => c.perfect >= 10));
  [[1000, 'Enaga Village', 'エナガ ビレッジ', 'エナガの むら'], [5000, 'Enaga Town', 'エナガ タウン', 'エナガの まち'], [10000, 'Enaga City', 'エナガ シティ', 'エナガの とかい'],
    [30000, 'Enaga Kingdom', 'エナガ キングダム', 'エナガ おうこく'], [100000, 'Enaga Planet', 'エナガ プラネット', 'エナガ わくせい'],
    [300000, 'Enaga Galaxy', 'エナガ ギャラクシー', 'エナガ ぎんが'], [1000000, 'Enaga Universe', 'エナガ ユニバース', 'エナガ うちゅう']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_ENAGA, `e${n}`, en, kana, ja, `シマエナガを あわせて ${n.toLocaleString()}羽`, c => c.enaga >= n)));
  [[3, 'Three Days', 'スリー デイズ', '3日 あそんだ'], [7, 'One Week', 'ワン ウィーク', '1しゅうかんの なかま'], [30, 'One Month', 'ワン マンス', '1か月の ゆうしゃ'], [100, 'Hundred Days', 'ハンドレッド デイズ', '100日の でんせつ']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_DAY, `d${n}`, en, kana, ja, `${n}日 あそぶ`, c => c.days >= n)));
  [[3, 'Daily Typer', 'デイリー タイパー', 'まいにち タイパー'], [7, 'Every Day Hero', 'エブリデイ ヒーロー', 'まいにちの ヒーロー']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_DAY, `ds${n}`, en, kana, ja, `${n}日 つづけて あそぶ`, c => c.dayStreak >= n)));
  // ひみつ：取るまでは ？？？ と ヒントだけ
  [['wed', 'Wednesday Wizard', 'ウェンズデー ウィザード', '水よう日の まほうつかい', 'Wednesday を ミスなしで 打つ', 'いちばん つづりが ややこしい 曜日は？'],
    ['lucky', 'Lucky Seven', 'ラッキー セブン', 'ラッキー セブン', 'ちょうど 777羽で おわる', 'ラッキーな 数で おわると…'],
    ['allModes', 'All Rounder', 'オール ラウンダー', 'なんでも 名人', '同じ日に 4つの モードを ぜんぶ あそぶ', '4つの あそびかた'],
    ['today', 'Calendar Kid', 'カレンダー キッド', 'こよみの 子', 'きょうの 曜日の 単語を 打つ', 'カレンダーを 見てごらん'],
    ['abc', 'ABC Hero', 'エービーシー ヒーロー', 'ABCの ヒーロー', '1回で a〜z の 26文字を ぜんぶ 正しく 打つ', 'アルファベット ぜんぶ']]
    .forEach(([k, en, kana, ja, cond, hint]) => L.push(T(G_SECRET, `s_${k}`, en, kana, ja, cond, c => !!c.secret[k], {secret: true, hint})));
  return L;
}
export const GROUPS = [G_RANK, G_STAGE, G_THEME, G_LEARN, G_EAR, G_BACK, G_STREAK, G_ENAGA, G_DAY, G_SECRET];

// 結果画面の「つぎは〜まで あと」：いちばん近い 2つ（数で 進むもの）
export function nearest(titles, c, got, n = 2) {
  const prog = [];
  const add = (t, cur, need, unit) => { if (!got[t.id] && cur < need) prog.push({t, cur, need, left: need - cur, ratio: cur / need, unit}); };
  for (const t of titles) {
    const m = t.id.match(/^(lr|ls|vo|cb|sk|e|d|ds)(\d+)$/);
    if (m) {
      const need = +m[2], cur = {lr: c.learned, ls: c.listenGood, vo: c.voiceGood, cb: c.comeback, sk: c.streakMax, e: c.enaga, d: c.days, ds: c.dayStreak}[m[1]];
      add(t, cur, need, {lr: '語', ls: '語', vo: '語', cb: '語', sk: '打', e: '羽', d: '日', ds: '日'}[m[1]]);
    }
    const th = t.id.match(/^th_(\w+)_(see|jp)$/);
    if (th && c.themeProg?.[th[1]]) { const p = c.themeProg[th[1]][th[2]]; add(t, p.good, p.total, '語'); }
    const st = t.id.match(/^st_(\w+)_(half|all)$/);
    if (st && c.stage?.[st[1]]) { const g = c.stage[st[1]]; add(t, g.learned, st[2] === 'half' ? Math.ceil(g.total / 2) : g.total, '語'); }
  }
  // 「つぎの1つ」だけを グループごとに 残し、近い順に
  const seen = new Set();
  return prog.sort((a, b) => b.ratio - a.ratio).filter(p => { const k = p.t.grp + (p.t.id.match(/^th_\w+_(see|jp)/)?.[1] || p.t.id.match(/^st_\w+?_/)?.[0] || p.t.id.replace(/\d+$/, '')); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n);
}
