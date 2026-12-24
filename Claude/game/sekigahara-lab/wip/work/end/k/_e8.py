import sys; sys.path.insert(0,'../end_out')
from _sub import sub
L=open('CLAUDE.md',encoding='utf8',newline='').read().replace('\r\n','\n').split('\n')
a=next(l for l in L if l.startswith('- **冒頭とタイトル**')); b=next(l for l in L if l.startswith('- `node tests/play.mjs'))
sub('CLAUDE.md',[(a+'\n',a+"""
- **上の説明**：赤い背景（`#card.turn`）は main.js の `TURNS` に挙げた転機だけ、ほかは灰。目安は 2〜3 割。出す時間は `readMs`（1文字110ms、最短4秒に0.6秒を足す）を下回らない。`trimSceneReading` は台詞の間と余韻だけを詰め、読む時間は削らない。変えたら `tests/cards.mjs` で「問題 0件」を確かめる。
- **結び（epilogue.js）**：東軍の勝ちは kubi の後の finale、西軍の勝ちと引き分けはその知らせの後に `endingDue` が立ち、台詞と寄りが終わってから `startEnding`。夕暮れの3カット（14.4秒）→結果→武将図鑑→タイトル。放置でもタイトルへ戻る（結果32秒、図鑑の後20秒）。自由視点では映像なしで結果だけ。日の高さは `pv.view.envT` で固定し、決着の時刻によらない。曲は `tools/epilogue.mjs` で data/epilogue.js に焼く。筆の字を変える時は card_font.css にある字だけで書く。finale の59秒の図は履歴から見られる。
"""),(b+'\n',b+"""
- `node tests/cards.mjs <出力.md> [もしも] [最長の秒数] [版のフォルダ] [始める時刻]` … 上の説明の全件について、出たか・何秒出たか・読むのに足りるか・寄りの間も残るかを表にする
- `node tests/ending.mjs <出力> [始める時刻] [もしも] [品質] [幅] [間隔秒] [1=飛ばす]` … 結びから結果・武将図鑑・タイトルまでの検査と撮影
""")])
