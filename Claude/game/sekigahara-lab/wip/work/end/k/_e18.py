import sys; sys.path.insert(0,'../end_out')
from _sub import sub
s=open('CLAUDE.md',encoding='utf8',newline='').read().replace('\r\n','\n')
a=[l for l in s.split('\n') if l.startswith('- **結び（epilogue.js）**')][0]; b=[l for l in s.split('\n') if l.startswith('- `node tests/ending.mjs')][0]; c=[l for l in s.split('\n') if l.startswith('- **上の説明**')][0]
sub('CLAUDE.md',[(a,"""- **結び（epilogue.js）**：東軍の勝ちは kubi の後の finale、西軍の勝ちと引き分けはその知らせの後に `endingDue` が立ち、台詞と寄りが終わってから `startEnding`。夕暮れの3カット（14.4秒）の最後の画をそのまま残し、その上に結果をのせた一枚絵（`showSummary`）になる。行き先は、武将図鑑が第一、CG技術解説が第二、もしもが第三で、大きさもこの順。自由視点では映像を飛ばして一枚絵だけ。放置すると40秒（図鑑の後は25秒）でタイトルへ。スキップは押してほしくないので隅に薄く、3.5秒後か手を動かした時だけ出す（ユーザーの指定）。日の高さは `pv.view.envT` で固定し、決着の時刻によらない。曲は `tools/epilogue.mjs` で data/epilogue.js に焼く。映像の字は card_font.css、一枚絵の題とボタンの字は ending_font.css にある字だけで書く。finale の59秒の図は履歴から見られる。
- **CG技術解説の入口**：main.js の `openCgGuide(back)` の一か所。今は「描画の見どころ」を一巡りする。解説の画面ができたら中身を差し替え、見終えたら `back()` を呼べば一枚絵へ戻る。"""),
(c,c+" 例外は井伊直政が撃たれる場面（`CUTS.ii_wound.late`）で、題が先に出ると結末が分かるため、履歴も伏せて場面の後に説明を出す。"),
(b,"- `node tests/ending.mjs <出力> [始める時刻] [もしも] [品質] [幅] [間隔秒] [1=飛ばす]` … 結びから一枚絵、三つのボタンと戻り、タイトル、二周目までの検査と撮影。`EN_H=844 EN_SHOT=1` で縦の画面の一枚絵だけを撮る")])
