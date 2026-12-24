import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/main.js',[
 ("  // 残りの合戦時間を、最後の台詞の余韻・カメラ移動まで含めた上映時間に配る。\n","  // 残りの合戦時間を、最後の台詞の余韻・カメラ移動まで含めた上映時間に配る。説明を読む時間は、次の出来事が近くても削らない\n"),
 ("""      if (column?.order.target === 'ishida') {
        cardEl.hidden = true;
""","""      if (column?.order.target === 'ishida') {
"""),
 ("""      // 広家の独白が消えてから南宮山を離れ、交戦中の平地を見渡して場面を結ぶ。
      cardEl.hidden = true;
""","""      // 広家の独白が消えてから南宮山を離れ、交戦中の平地を見渡して場面を結ぶ。説明は、見渡し終えるまで残す
"""),
 ("let highlightLeft = 0;\nconst pendingCards","""// 戦の流れを変えた出来事。上の説明を赤で出す。ほかはすべて灰色
const TURNS = new Set(['nukegake', 'fukushima_first', 'sakon', 'kobaya_betray', 'kobaya_early', 'four_betray', 'yoshitsugu', 'konishi_flee', 'ukita_flee', 'mitsunari_flee', 'east_win', 'breakout', 'ii_wound',
  'kobaya_neutral', 'kobaya_west', 'shimazu_join', 'mori_descend', 'mori_rear', 'kobaya_breakthrough', 'ieyasu_withdraw', 'west_win', 'draw']);
// 説明を読み終えるのに要る時間（題を見つける間も入れる）
const readMs = (info) => Math.max(4000, info.body.replace(/<[^>]*>/g, '').length * 110) + 600;
let highlightLeft = 0;
const pendingCards"""),
 ("  cardEl.classList.toggle('cine', !!info.cine);\n","  cardEl.classList.toggle('cine', !!info.cine); cardEl.classList.toggle('turn', !info.cine && TURNS.has(e.id));\n"),
 ("  const readTime = shown ? 3600 : talkTime || Math.max(9000, info.body.length * 110);","  const readTime = shown ? 3600 : Math.max(talkTime || 9000, readMs(info));"),
])
sub('site/max.css',[("#card { top: 64px; }","""/* 上の説明：重要な転機は赤、普通の解説は灰。後ろが白い霧でも黒い煙でも字が読める濃さにする */
#card:not(.cine):not(.wide), .cutin #card:not(.cine):not(.wide) { background: rgba(66,68,70,.94); color: #fbf6ea; border-top: 3px solid #b9bcbe; } #card:not(.cine):not(.wide) .meta { color: #e6e2d6; opacity: 1; }
#card.turn:not(.cine):not(.wide), .cutin #card.turn:not(.cine):not(.wide) { background: rgba(142,24,16,.95); color: #fff8ec; border-top-color: #f0c987; } #card.turn:not(.cine):not(.wide) .meta { color: #ffe6bf; }
#card { top: 64px; }""")])
