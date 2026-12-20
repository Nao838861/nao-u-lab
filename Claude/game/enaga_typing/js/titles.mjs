// 現行の称号だけに獲得条件を持たせる。以前の称号は保存済みのIDから名前を引くために残す。
import {RANKS} from './score.mjs';

const T = (grp, id, en, kana, ja, cond, test, extra = {}) => ({grp, id, en, kana, ja, cond, test, ...extra});
const G_RANK = 'ランク', G_STAGE = 'ステージ', G_THEME = 'テーマ', G_LEARN = '覚えた', G_EAR = '聞き取り', G_BACK = '苦手から上手へ', G_STREAK = '連続',
  G_ENAGA = 'シマエナガ', G_DAY = '毎日', G_SECRET = 'ひみつ';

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
  elem: [['Elementary Star', 'エレメンタリー スター', '小学校の星'], ['Elementary Master', 'エレメンタリー マスター', '小学校 マスター']],
  jh1: [['Junior One Star', 'ジュニア ワン スター', '中1の星'], ['Junior One Master', 'ジュニア ワン マスター', '中1 マスター']],
  jh2: [['Junior Two Star', 'ジュニア ツー スター', '中2の星'], ['Junior Two Master', 'ジュニア ツー マスター', '中2 マスター']],
  jh3: [['Junior Three Star', 'ジュニア スリー スター', '中3の星'], ['English Graduate', 'イングリッシュ グラデュエイト', '英語の卒業生']],
};

export function buildLegacyTitles(themeLabels, stages) {
  const L = [];
  for (const [mode, [name, names]] of Object.entries(RANK_SERIES))
    names.forEach(([en, kana, ja], i) => L.push(T(G_RANK, `r_${mode}_${RANKS[i][0]}`, en, kana, ja,
      `${name}で ${RANKS[i][0]}ランク（${RANKS[i][1]}羽）`)));
  for (const [st, name] of stages)
    L.push(T(G_STAGE, `st_${st}_half`, ...STAGE_EN[st][0], `${name}の単語の半分を「日本語だけ」で上手に`));
  for (const [th, label] of Object.entries(themeLabels)) {
    const [en, kana, ja] = THEME_EN[th] || [th, th, label];
    L.push(T(G_THEME, `th_${th}_see`, `${en} Typer`, `${kana} タイパー`, `${ja} タイパー`,
      `「${label}」の単語を全部「見て打つ」で上手に`));
    L.push(T(G_THEME, `th_${th}_jp`, `${en} Master`, `${kana} マスター`, `${ja} マスター`,
      `「${label}」の単語を全部「日本語だけ」で上手に`));
  }
  return L;
}

export function buildTitles(stages) {
  const L = [];
  for (const [st, name] of stages) {
    L.push(T(G_STAGE, `st_${st}_all`, ...STAGE_EN[st][1], `${name}の単語を全部「日本語だけ」で上手に`,
      c => !!c.stage?.[st] && c.stage[st].learned >= c.stage[st].total));
  }
  [[1, 'First Word', 'ファースト ワード', 'はじめての ことば'], [10, 'Word Hunter', 'ワード ハンター', 'ことば ハンター'],
    [30, 'Word Collector', 'ワード コレクター', 'ことば あつめの 名人'], [50, 'Word Hero', 'ワード ヒーロー', 'ことばの ヒーロー'],
    [100, 'Word Wizard', 'ワード ウィザード', 'ことばの まほうつかい'], [200, 'Word Champion', 'ワード チャンピオン', 'ことばの チャンピオン'],
    [300, 'Dictionary King', 'ディクショナリー キング', 'じしょの 王さま'], [400, 'Word Legend', 'ワード レジェンド', 'ことばの でんせつ'],
    [600, 'Word Sage', 'ワード セージ', 'ことばの けんじゃ'], [800, 'Word Emperor', 'ワード エンペラー', 'ことばの こうてい'],
    [1000, 'Living Dictionary', 'リビング ディクショナリー', 'あるく じしょ'], [1300, 'Word Universe', 'ワード ユニバース', 'ことばの うちゅう']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_LEARN, `lr${n}`, en, kana, ja, `「日本語だけ」で ${n}語を覚える`, c => c.learned >= n)));
  [[10, 'Good Listener', 'グッド リスナー', 'よく 聞く 子'], [50, 'Sound Catcher', 'サウンド キャッチャー', 'おとの キャッチャー'], [100, 'Listen Master', 'リッスン マスター', 'ききとり マスター']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_EAR, `ls${n}`, en, kana, ja, `「聞いて打つ」で ${n}語を上手に`, c => c.listenGood >= n)));
  [[10, 'Good Ears', 'グッド イヤーズ', 'じごくみみ'], [50, 'Sharp Ears', 'シャープ イヤーズ', 'するどい みみ'], [100, 'Super Ears', 'スーパー イヤーズ', 'ちょうおんぱ みみ']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_EAR, `vo${n}`, en, kana, ja, `「声だけ」で ${n}語を上手に`, c => c.voiceGood >= n)));
  [[1, 'Comeback Kid', 'カムバック キッド', 'まけない 子'], [10, 'Comeback Hero', 'カムバック ヒーロー', 'ふっかつの ゆうしゃ'], [50, 'Never Give Up', 'ネバー ギブ アップ', 'あきらめない 王さま']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_BACK, `cb${n}`, en, kana, ja, `「苦手」の単語を ${n}語「上手」に`, c => c.comeback >= n)));
  [[10, 'No Miss 10', 'ノーミス テン', 'ミスなし 10'], [30, 'No Miss 30', 'ノーミス サーティ', 'ミスなし 30'], [50, 'Steady Hands', 'ステディ ハンズ', 'ぶれない 手'],
    [100, 'Iron Fingers', 'アイアン フィンガーズ', 'てつの ゆび'], [150, 'Perfect Machine', 'パーフェクト マシーン', 'かんぺき マシーン']]
    .forEach(([n, en, kana, ja]) => L.push(T(G_STREAK, `sk${n}`, en, kana, ja, `ミスなしで ${n}打続ける`, c => c.streakMax >= n)));
  L.push(T(G_STREAK, 'pf1', 'Perfect Run', 'パーフェクト ラン', 'かんぺきな60秒', '60秒ミスなし（30打以上）', c => c.perfect >= 1));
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
export const GROUPS = [G_STREAK, G_BACK, G_ENAGA, G_DAY, G_EAR, G_LEARN, G_STAGE, G_SECRET];
export const seriesOf = t => t.id.replace(/\d+$/, '');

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
    const st = t.id.match(/^st_(\w+)_all$/);
    if (st && c.stage?.[st[1]]) { const g = c.stage[st[1]]; add(t, g.learned, g.total, '語'); }
  }
  // 同じ系列からは一番近いものだけを残す。
  const seen = new Set();
  return prog.sort((a, b) => b.ratio - a.ratio).filter(p => {
    const k = seriesOf(p.t);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, n);
}
