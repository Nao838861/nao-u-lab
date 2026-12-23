# 関ヶ原 1600 極 — 引き継ぎメモ（2026-12-23）

17万人の合戦を実地形で再生する three.js r160 / WebGL2 の作品。ビルド不要の静的サイト。会話は日本語で、簡潔に。

- 公開先: https://claude.ai/artifact/MFuQofGikbETgBAtXkChwv （slug a40b7c2c-3c74-4049-8849-aaab29ba2179、公開中の版 1798030894-b784、公開範囲 public、title「関ヶ原 1600 極」、capabilities downloads）
- `site/` … 開発中（未公開）。`site_published_ref/` … 公開中に近い版の比較用（data と img は省略。公開版はこれに品質の自動引き下げ廃止を加えたもの）
- 動かし方: `start-server.bat`、または `python serve.py` → http://localhost:8765/ （three.js は cdn.jsdelivr.net から読む）。Windows の `python -m http.server` は .js を text/plain で返し、読み込めないことがある
- 品質は URL の `?q=light|high|ultra|insane`

## 主なファイル（site/js）
- main.js 進行・カメラ・激戦・名場面・予告編の入口 / battle.js 戦況の計算 / engine.js 遅延描画 / world.js 地形・木・草
- troops.js 兵の描画と姿勢パス / agents.js 近くの兵の個別AI / motion.js 動きの台帳 / bodies.js 従来の兵モデル(LOD 0-3)
- hero.js 寄り専用の兵と武将（新）/ heads.js + data/head.bin 頭と手（新。MakeHuman CC0 を tools/head/make.py で加工）
- scene.js 島津の捨て奸 / pv.js pvlist.js pvaudio.js mp4-muxer.js 予告編の上映・構成表・合成音・MP4書き出し

## いまの状態
- 新しい兵と武将は site/ に組み込み済みで、エラーは出ていない。石田三成の寄りだけ画で確認済み。戦闘中の足軽、ほかの武将は未確認。
- troops.js の T.loadHero が起動時に組み立てる。寄りの対象は T.lod の中で、個別AIの兵から近い順に T.hMax 人まで選ぶ。望遠では焦点距離に応じて距離を延ばす。
- 種別(a0.z): 10-21 武将ごとの兜飾り、22 顎髭、23 頬髭、26 兜、27 陣羽織、28 采配、29 直政の槍。光沢(a0.w): .15 陣羽織 .20 襟 .25 肌 .45 目 .6 札と威糸

## 次にやること（ユーザーの希望）
1. 武将の寄り（leadShot で agents.quiet=true）では周りの兵が旧モデルのまま。新モデルになるようにする
2. 戦闘中・各武将の見た目と、実機での速さを確認して直す
3. 馬も同じ細かさに作り直す
4. PVの作り直し。関ヶ原全体の話にする（島津一本は不可）。方針は「一人が動くと戦場が動く」: 足軽の背中から切らずに上昇して17万人 / 火縄から盆地全体の煙 / 一組の斬り合いから真上へ引く / 小早川の背中ごしに戦場→一万五千が斜面を雪崩れ落ちる / 島津の一発 / 夕暮れの空の盆地。激突の連続カットは減らし、黒地の文字は2回まで
5. 小早川の寝返り（12:06ごろ）の駆け下りを先に試作。松尾山の木で隠れるなら、PVの間だけ間引くか上空から追う

## 約束ごと
- 流血や残虐な表現は描かない。迫力は火花・土・煙で出す
- 品質を自動で下げない（ユーザーの希望）
- 公開はユーザーの了承を得てから。tests/ は以前のクラウド環境用で、パスの直しが要る。この PC で動くのは `node tests/shot_local.mjs <出力フォルダ> [品質]`（開始・石田勢・寝返りの3場面を撮り、エラーと fps を出す）
- 置き場所は nao-u-lab の `Claude/game/sekigahara-lab/`（2026-12-23 に zip から展開）。nao-u-lab は公開リポジトリだが、開発版を入れることは了承済み。Pages（master）、agentic-arcade、公開アーティファクトへ出すのは別途了承を得てから
