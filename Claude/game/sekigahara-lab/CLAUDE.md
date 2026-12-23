# 関ヶ原 1600 極 — 引き継ぎメモ（2026-12-23）

17万人の合戦を実地形で再生する three.js r160 / WebGL2 の作品。ビルド不要の静的サイト。会話は日本語で、簡潔に。

- 公開先: https://claude.ai/artifact/MFuQofGikbETgBAtXkChwv （slug a40b7c2c-3c74-4049-8849-aaab29ba2179、公開中の版 1798030894-b784、公開範囲 public、title「関ヶ原 1600 極」、capabilities downloads）
- `site/` … 開発中（未公開）。`site_published_ref/` … 公開中に近い版の比較用（data と img は省略。公開版はこれに品質の自動引き下げ廃止を加えたもの）
- 動かし方: `start-server.bat`、または `python serve.py` → http://localhost:8765/ （three.js は cdn.jsdelivr.net から読む）。Windows の `python -m http.server` は .js を text/plain で返し、読み込めないことがある
- 品質は URL の `?q=light|high|ultra|insane`

## 主なファイル（site/js）
- main.js 進行・カメラ・激戦・名場面・予告編の入口 / battle.js 戦況の計算 / engine.js 遅延描画 / world.js 地形・木・草
- troops.js 兵の描画と姿勢パス / agents.js 近くの兵の個別AI / motion.js 動きの台帳 / bodies.js 従来の兵モデル(LOD 0-3)
- hero.js 寄り専用の兵と武将（新）/ horse.js 寄り専用の馬（新）/ heads.js + data/head.bin 頭と手（新。MakeHuman CC0 を tools/head/make.py で加工）
- scene.js 島津の捨て奸 / pv.js pvscene.js pvfont.js pvlist.js pvaudio.js mp4-muxer.js 予告編の上映・作り込みの場面・筆の字体・構成表・合成音・MP4書き出し

## いまの状態（ユーザーの希望5項目は 2026-12-23 に一通り実装）
- 兵・武将・馬とも、寄りは新モデル（LOD H）。troops.js の T.loadHero が起動時に組み立て、T.lod の中で個別AIの兵から近い順に T.hMax 人まで選ぶ。望遠では焦点距離に応じて距離を延ばす。
- 武将の寄りでも個別AIは動く。カメラとの間に立つ兵は agents.js の veil()、枝葉と幹は world.js の uVeil が払う。
- 馬は horse.js。背骨に沿った断面（TRUNK, HEAD）を一枚の面にし、馬具はその面をなぞる ribbon / tassel で作る。骨を途中で変えるときは P() の骨の引数を必ず関数で渡す（配列のまま渡すと別の骨に付いて宙に浮く）。
- 倒れた兵は 100m 四方ごとに見える所だけを3段の細かさで描く（troops.js の lodCorpses）。
- 予告編は pvlist.js の構成表が正本。rise（足軽の背中→上空）、pull（斬り合い→真上）、back（武将の背中ごし）、army（軍勢を追う）を pv.js に足した。松尾山の木は W.glade で章の間だけ払い、終わると戻す。音は pvaudio.js が表の key を目印に置くので、key を消すと音が作れなくなる。
- 予告編は75.6秒（2026-12-24 の作り直し）。冒頭の rise は7秒あたりで正面に福島勢が見える（foe）。夕暮れの home は倒れた兵（strew）の上を低く越え、題字の前では誰も映らない。島津の発砲と落馬は見せ所なので削らない。落馬は、後ろを駆け抜ける味方・土煙・構図を変えない（ユーザーの指定）。
- pvscene.js は本物の戦況とは別に組んだ舞台（clash=開戦の激突・騎馬・槍、rout=大谷勢の崩れ）。右が東軍、左が西軍。舞台のあいだ、実際の戦況の兵は agents.stash/unstash で退避する。兵種は 3=荷運び、6=旗持ち。
- pull は選んだ場所に東軍が勝つ一組を据え直し、寄りのあいだは fend で周りの兵を画面の外へ流す。途中から撮ると兵の配置が変わるので、確認は通しの書き出しで行う。
- 馬の鐙（SL/SR）と手綱の端（PRP）は専用の骨で、落馬では振り子の計算で揺れる（motion.js の swing）。鼻先の形は horse.js の snout。
- 題字と人名は Yuji Boku（SIL OFL、使う字だけを pvfont.js に収録）。字を増やす時は字体の切り出しをやり直す。P.brush=false で人名が明朝になる。
- 曲は尺八・能管・三味線・琵琶・小鼓・締太鼓・拍子木・掛け声を合成。静寂→壮大→28.8秒で一瞬の静まり→33.6秒から手数で最高潮→50秒から緊張と緩和→結び。強弱より打つ細かさで上げる（ユーザーの指定）。
- 曲は自作の8小節の主題（TH と CH）を場面ごとに厚くし、激突で一音上げ、題字で長調にする。場面ごとの音量は mix。1小節2.4秒なので、尺を変える時は小節の頭をずらさない。
- 激戦の章の兵は、同じ乱数でも書き出すたびに少し違う絵になる。書き出したら必ず通しで見る。
- 手前を描かない境目（near）は nearestGround が決める。地面だけでなく近くの隊と大将までの距離でも抑える（谷を向くと大将が切れて消えていた）。
- 種別(a0.z): 10-21 武将ごとの兜飾り、22 顎髭、23 頬髭、26 兜、27 陣羽織、28 采配、29 直政の槍。光沢(a0.w): .10 毛並み .11 額に流れ星の出る馬の頭 .15 陣羽織 .20 襟・組紐 .25 肌 .45 目 .6 札と威糸

## 確かめ方（この PC で動くもの）
- `node tests/snap.mjs <出力> <場面.json> [品質] [幅]` … 時刻・武将・カメラを指定した静止画
- `node tests/pv_sheet.mjs <出力> [間隔秒] [品質] [始まり] [終わり]` … 予告編を一定間隔で撮る
- `node tests/pv_sound.mjs <出力.wav> [music]` … 予告編の音だけを作り、場面ごとの音量を表にする。music を付けると効果音を抜く
- `node tests/pv_export.mjs <出力.mp4> [高さ] [毎秒] [品質]` … 予告編を MP4 に書き出す。出力名を `live` にすると、画面での上映を最後まで流して止まりを調べる
- `node tests/shot_local.mjs <出力> [品質]` … 3場面とエラー・fps。tests/ のほかの物は以前のクラウド環境用で、パスの直しが要る

## 約束ごと
- 流血や残虐な表現は描かない。迫力は火花・土・煙で出す
- 品質を自動で下げない（ユーザーの希望）
- 公開はユーザーの了承を得てから。
- 置き場所は nao-u-lab の `Claude/game/sekigahara-lab/`（2026-12-23 に zip から展開）。nao-u-lab は公開リポジトリだが、開発版を入れることは了承済み。Pages（master）、agentic-arcade、公開アーティファクトへ出すのは別途了承を得てから
