# 解説の土台：KIYAKU.md に無い細部（巻の担当へ）

検査: `bash K/gpu.sh node tests/kaisetsu.mjs <写しの根> <巻 | 6-1 | 6-2..6-5> <出力>`。`--beats=2,3`（その番だけ）`--at=.5`（ビートのどこで撮るか）`--q=high` `--w=1600 --h=900` `--perf`（fps と GPU 合計）`--thumb`（目次用の見出し画像）。
ブラウザで見る時は `?kaisetsu=6-1`。コンソールの `__kai.errors` に誤りの一覧、`__kai.mats()` にマテリアル名。

## 座標と場所
- `cam/look: [dx, h, dz]` は **x が東＋、z が南＋**。h はその地点の地面からの高さ。`rel: true`（scene か beat）なら [右, 高さ, 前]（隊の向き基準）。
- `at`: 部隊id、`[x,z]`、`[緯度,経度,'ll']`、`'front:福島id'`（接触中の隊）、`'duel:ukita'`（組み合っている所。`rel` 推奨）、`'lead:ishida'`（大将本人）、関数 `(kit)=>({x,z,yaw})`。
- beat の追加: `at`（基準の変更）、`fov`、`ease: inout|linear|in|out|cut`、`orbit: 度`（注視点の周りを回る）、`arc: m`（山なり）、`still:true`。scene の追加: `q: 'ultra'`（画質の固定。必要な章だけ）、`slow`、`dof: 0`。
- `scene.t` が前の章とほぼ同じなら時刻移動をせず、カメラが飛んでつながる。同じ巻では時刻をなるべく揃える。

## 画
- `kit.pass(名前, GLSL, uniforms, { label })`。uniform は `{value}`・生の値・`() => テクスチャ`（毎フレーム引き直す。画面サイズで作り直される `kit.eng.b.*` は必ずこの形）。宣言は省略可。土台が宣言済みの名前を書いても構わない。追加で使える関数: `worldPos(uv,depth)` `viewZ(uv)`（m）`heat(0..1)` `segCol(0..3)` `toSrgb(線形)`。`uK` にビートの進み 0〜1。
- `kit.variant(名前, 'vol' | 'mat:troop0', [[前,後]], { defines, uniforms, label })`。見つからない時は `__kai.errors` に出て、その差し替えは無効になる（巻全体は動く）。重ね掛け可。
- 左右比較を差し替えで行う: `variant:'名前', show:{split:.5,label:[…]}` または `show:{pass:'variant:名前',split:.5}`。**両側を毎フレーム同じ条件で別々に描く**（TAA の履歴も別）。境界は自動でゆっくり動き、つかめば止まる。
- `show.stack` の要素: pass 名、`'final'`、`'variant:a+b'`、`'wire:troop0'`、中間バッファ名（`tAO` など）。`mode`: wipe / slabs / grid / slit。label は配列で上書き。wipe・slabs・grid は先頭に完成画が自動で入る。variant は1枚ごとに再描画するので4つまで。
- `wire: true | { mat:'troop0,troop1', k }`。`ghost: true | { cascades, chunks:true, all }`（ビート開始時の画角で止め、cam でその外へ出る）。
- `focus: { box:[x,y,w,h] 0〜1 | at:[x,y,z], r:m, label, zoom:2, zoomLabel, dim }` または `(kit,k)=>({…})`。
- `sweep: { knob, from, to }` は自動で一往復し、値と GPU 時間のグラフを出し、最後に操作を渡す。`big: ['44','単位']` / `[(kit,k)=>'…','単位']`。`legend: [['名前','c0'|'in'|'hot'|'off'|'#色']]`（章にも置ける）。
- 色: `kit.C.c0〜c3`（赤緑青黄）`in`（水色）`hot`（橙）`off`（灰）`gold`、`kit.C.seg[i]`。

## 図（draw）。座標は CSS px、box は [x,y,w,h]
- 字幕・題・欄に重ならない範囲は `kit.safe`（{x,y,w,h}）。必ずこの中に置く。左下はツマミと凡例。
- `kit.project(x,y,z|[x,y,z])`、`kit.line3(g,a,b)`（世界の線分。beginPath と stroke は自分で）、`kit.at3(x,z,h)`、`kit.unit(id)`→[x,y,z]。
- `kit.text(g,文,x,y,{size,color,align,bold,mono,bg})` `kit.arrow(g,x0,y0,x1,y1,{color,text,dash})` `kit.bars(g,[[名,値,色?]],box,{title,unit,max})`（null は「測れません」、空は「計測しています」）`kit.plot(g,点列|点列の列,box,{title,xLabel,yLabel,at})`。
- `kit.pip(g, 'tVol'|pass名|テクスチャ, box, 題, { sub, mode, gain, bias, uv, z })`→ `.at(u,v)`。mode: rgb r g b a normal depth heat motion hdr。`kit.link(g, 小窓の点, [x,y,z])`。`kit.tex` は枠なしの小窓。
- 小窓は図の上に重なる。小窓の中へ書き込む文字は隠れるので、外に置く。

## ツマミと後始末
- `kit.knob` の値は、章を出ると元へ戻る。`U.uFogP`・`uCloud`・`uSunDir`・`uSunCol`・`eng.haze`・`uThin` などは**本編が毎フレーム書き直す**ので、set では自分の変数に入れ、`kit.on('frame', () => {…})`（環境の更新の後・描画の前）で掛ける。
- `kit.eng.setQuality` は重い（全バッファの作り直し）。`eng.p.vol.define({STEPS:n})` を使う。
- イベント: `enter:6-1` `leave:6-1` `beat:6-1:2`（1始まり）`leave:6-1:2` `frame`（dt,k）。
- `kit.add(obj)` は仕上げの後に重なる（色はそのまま、前後は見ない）。`{late:true}` か ShaderMaterial は `eng.late`（露出の影響を受ける HDR）。章を出ると自動で外れる。
- `kit.gpu()` は sky ao vol light taa dof mb down up expo final に加え shadow0〜3 smoke gbuffer fx late pose crowd（ms、平滑済み）。`kit.cpu()`（ms）、`kit.tris()`→{total,by:[{name,inst,tris,per}]}（本描画のみ）、`kit.counts()`→{people,seen,agents,hero,trees,chunks,tris,calls,w,h}。
- リール `reel.js` は `export default (kit) => {…}`（Promise か `{step(dt),done:Promise,stop()}` を返す）。`kit.seek(秒,false)` `kit.setCam([x,y,z],[x,y,z],fov)` `kit.show(beat)` `kit.playing(true)` `kit.rate(x)` `kit.end()` `kit.over`。
