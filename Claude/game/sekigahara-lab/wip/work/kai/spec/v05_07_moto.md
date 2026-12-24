# 巻0・3・5・6・7（描画エンジン）

値は開発版の実コード（`site/js/engine.js`、群衆の影だけ `troops.js`）から。断りがなければ画質「最高（ultra）」。容量は 1920×1080、描画倍率 1.0 で計算した値。

## 巻0　フレーム構成

### 0-1 パスの順番と render target
- 順番: 姿勢（MRT）→ sky LUT（太陽の向きが変わった時だけ）→ CSM 4段 → 硝煙の splat → G-buffer → AO → ボリュメトリクス → lighting（full-screen 1枚）→ 半透明 → TAA → motion blur → DOF → late → bloom → 自動露出 → 仕上げ。
- G-buffer は 3 MRT ＋ depth で 24 B/px。
  - RT0 RGBA8: RGB＝√albedo、A＝metalness。
  - RT1 RGBA16F: RGB＝world normal（xyz をそのまま）、A＝roughness＋2×シェーディングモデル番号。
  - RT2 RGBA16F: RG＝UV 空間の motion vector、B＝transmission（漆だけ clear coat の量）、A＝emissive。
  - depth: D32F。
- HDR 系は全部 RGBA16F・full-res: lighting 1、TAA history 2、DOF 1、motion blur 1（40 B/px）。AO は 1/2 解像度で RGBA16F（1値しか使わない）。霧と雲も 1/2 解像度の RGBA16F（RGB＝inscatter、A＝transmittance）。
- 画面解像度に比例する分は 約73 B/px、1080p で約152 MB。CSM は 4096² × 4段で、depth 24bit が 256 MB。加えて使わない R8 の color attachment が 64 MB 付いている（削れる無駄）。
- lighting は tile/cluster に分けない。光源は太陽1、篝火12まで（固定ループ、半径30 m）、寄り用の補助光1。

### 0-2 G-buffer のパッキング
- √albedo: 8bit のまま暗部の階調を稼ぐ gamma 2.0 相当。読む側は2乗。
- 番号と roughness の同居: `cls = int(a*0.5)`、`rough = a - 2*cls`。0 標準、1 葉、2 肌、3 漆、4 絹・布。half の刻みは値が 8〜10 の時 1/128 なので、絹・布の roughness は約128段階しかない。
- normal は octahedral にしない。RT1 の RGB 48bit をそのまま使い、復号の計算を省く。RGB10A2 + octahedral に比べて 4 B/px 多い。
- 水は「metalness > 0.99 かつ番号 0」という予約値で判定し、F0=0.02 に置き換える。
- world position は持たず、depth と `uInvVP`（jitter 込み）から復元する。reversed-Z ではない。near を「最寄りの地面までの距離×0.12」で 0.25〜60 m に動かし、far は 60 km 固定。

### 0-3 lighting パスの中身
- 1 px あたりの fetch（影のある地上の画素）: G-buffer 4、AO 1、霧の upsample 8（depth 4＋色 4）、影の blocker 6＋PCF 12、contact shadow 最大12、雲の影 2（3D ノイズ）、sky LUT 13（漆は 22）、群衆の影 2。
- 項の順: direct diffuse → direct specular → coat → sheen → transmission → ambient × AO → env specular × AO² → 篝火 → emissive → 霧の合成。

## 巻3　シェーディング

### 3-1 BRDF と環境光
- GGX（α = roughness²）、G は Schlick-Smith で k = α/2、F は Schlick。D·G は 30 で clamp（firefly 対策）。diffuse は Lambert。
- ambient は SH も probe も無い。sky LUT を法線側に傾けた4方向で引いて平均し、下向きの法線は地面の反射色（albedo 0.13/0.115/0.075）へ混ぜる。
- env specular は cubemap も SSR も無い解析式。反射ベクトルの仰角で「空・地平の帯・日の当たる地面」の3色を混ぜ、境の幅を roughness で広げる（0.05＋0.75×rough）。
- split-sum の LUT も無い。F0 + (max(1−rough, F0) − F0)(1−NV)⁵ に (1 − 0.75×rough) を掛けて済ませる。
- 出る画: 金具や漆に空と地平の境が一本映り、それらしく見える。隣の人や旗は映らない。

### 3-3 漆（clear coat 風）
- 下地の GGX の上に α=0.03 固定の GGX をもう1枚。F0=0.045。coat の分だけ下地を (1−Fc) 倍して、エネルギーを引く。
- env は roughness 0.12 でもう一度引く。AO は 25% だけ効かせ、陰でも艶が残るようにしている。

### 3-4 肌
- SSS のブラーはせず、lighting の中で完結させる。wrap diffuse の幅を RGB 別に 0.27 / 0.14 / 0.09、(N·L+w)/(1+w) の2乗。
- 影にも色を付ける。shadow を RGB 別に 0.76 / 0.95 / 1.0 乗し、半影だけ赤く残す。
- specular は2 lobe: α と 0.42α を 0.72 : 0.20。
- pre-integrated skin LUT と screen-space SSS は使っていない（この章は、いま作っているスキンシェーダーに合わせて書き換える）。

### 3-5 sheen・transmission
- sheen: (1−N·V)^2.6 の rim。Charlie ではない。絹・布だけ。
- 葉: forward scatter (V·−L)⁴×0.62 ＋ 裏面 0.20×(−N·L)。影の中でも、PCSS で得た遮蔽物までの距離 d を使って 0.5·exp(−0.42 d) だけ光を通す。樹冠の外側ほど明るくなる。

（3-2 は 0-2 に統合。3-6 bump と 3-7 footprint は、担当が各素材のコードから書く）

## 巻5　影・AO・大気

### 5-1 CSM 4段
- 4096² × 4、depth 24bit。範囲はカメラから最寄りの地面までの距離 d0（下限 6 m）に比例し、3.2 / 14 / 70 × d0（上限 9 km）。4段目は盆地全体で固定。寄れば自動で texel が細かくなる。
- 各段は視錐の区間の外接球に fit。球の半径は 2^(1/6)（約12%）刻みに切り上げ、中心は texel 単位に snap。寄り引きしない限り縁は這わない。
- 4段目は半径 6.5 km で 1 texel = 3.2 m。人の影は出ず、山と林だけ。
- bias は3つ重ね: normal offset（texel×(0.65＋2×(1−N·L))）、光の方向へ 0.5 texel、depth に 0.7 texel ぶん。
- 段の境目は blend せず、選択のしきい値を IGN で 6% 揺らす dither。2段を両方サンプルしないので cost は増えない。

### 5-2 更新頻度
- 段 0・1 は毎フレーム、段 2 は2フレームに1回、段 3 は10フレームに1回。行列も一緒に据え置くので、ずれは出ない。段 2 の兵の影だけ1フレーム遅れる。
- 段 3 を描くフレームだけ時間が跳ねる。4K で平均 0.7〜2.4 ms に見えるが、そのコマに集中する。

### 5-3 PCSS
- blocker search 6 taps ＋ PCF 12 taps。どちらも Vogel disk（r=√((i+0.5)/n)、黄金角 2.399963）で、画素ごとの IGN で回転。blocker と PCF は同じ回転角を使う。
- 探索の半径は 2.5〜14 texel。blocker が 0 なら、その場で「影なし」。
- 半影の幅 = 遮蔽距離 × 0.015（太陽の見かけの直径 0.0093 の約1.6倍）を texel に直し、1.1〜16 texel に clamp。
- hardware PCF は使わず、NEAREST で手動比較。12 taps の粒は TAA が消す。
- 出る画: 半影は接地点で細く、槍の先の側で広がる。上限 16 texel なので、近い段では高い木の影が本来より硬い。blocker 6 taps は細い物を見落とし、槍の半影の縁が静止画では点々になる。
- 段: 軽量 4、高 8、最高 12、極 20 taps。

### 5-4 contact shadow
- lighting の中で depth を 12 step。長さは距離×0.028（0.25〜14 m）、900 m まで。world で等間隔、IGN で jitter。
- 厚みは長さの 45% と仮定。始点から 45% を過ぎると薄め始め、先端で半分ほどにして、切れ目を隠す。
- CSM の bias で浮いた足元や、草の根元を埋める役。画面外と手前の物の裏は拾えない。

### 5-5 遠景の兵の影
- CSM の1 texel が 0.45 m を超える所だけ、1人＝1 point sprite で「日差しの向きに伸びた capsule」を 4096² の R8 に描く。範囲は高さに応じ 500〜6200 m。
- 人は長さ 1.75 m／tan(仰角)、上限 13 m。太さが texel を下回る時は幅を 0.9 texel に広げ、その分だけ濃さを下げる。
- 合成は screen（1−(1−a)(1−b)）。密集しても真っ黒にならない。lighting で直接光を 82%、ambient を 34% まで落とす。
- 兵のメッシュを影に描き直さずに、引いた画の接地感が出る。立った兵の体には掛けず、地面から 0.7〜2.4 m で消す。

### 5-6 AO（HBAO 系、half-res）
- 24 depth taps/px = 2 slices × 6 steps × 両側。
- 半径は world で max(1.6 m, 距離×0.014)、screen で 6〜90 px に clamp。約114 m より遠くは画面上で一定の大きさ。fov 38° の 1080p では、約28 m より近いと 90 px の上限に当たり、実効半径が 1.6 m を割る（10 m で約0.6 m）。
- step は t² 配置（中心寄り）。slice の角度と step の位置を、別々の IGN（64フレーム周期）でジッター。
- 各 tap は (D·N/|D| − 0.09) × (1 − 0.8·|D|/R)。片側ごとに最大値 h を取り、1−(1−h)² で強め、平均の 2.3 乗。GTAO の cos 重み付き積分はしていない。
- **専用ブラーは無し。** デノイズは TAA（α=0.085、実効 20 フレーム強）だけ。half→full は hardware bilinear で、depth を見ない。
- 出る画: 人と人の間や草摺の下に、1 m 規模の柔らかい暗がり。しわや札の隙間のような細かい遮蔽は出ない。カメラが速い間は粒が見え、人の輪郭に half-res の漏れが 1〜2 px 出る。
- 段: 軽量 6、高 10、最高 24、極 48 taps。

### 5-7 AO の掛け方
- 直接光には掛けない。ambient diffuse は、単色の AO と、albedo で持ち上げた AO（1−(1−AO)(1−0.7·albedo)）を 4:6 で混ぜる。明るい布の皺が黒く濁らない。
- env specular は AO²。葉は 40% 弱める。

### 5-8 大気
- 256×192 RGBA16F の LUT 1枚（方位×仰角）。仰角は √ で割り付け、地平線に texel を寄せる。
- 視線 20 step（t² 配置）、各 step で太陽へ 7 step の optical depth。Rayleigh＋Mie（g=0.55）＋ozone（25±15 km）。多重散乱は LUT を持たず、係数 0.055 の項を足すだけ。
- 太陽の向きが 0.001 以上動いた時だけ描き直す。太陽の色も、同じ式を CPU の 24 step で解いて揃える。

## 巻6　ボリュメトリクス

### 6-1〜6-2 レイマーチとサンプル配置
- froxel ではなく、half-res の画素ごとの直接レイマーチ。44 steps、最大 15 km、jitter は IGN で1画素1つ。
- 見下ろす視線は、地表の薄い層（100 m／sin）に 72% の step を集める。見上げる視線は、足元の土煙を抜けるまでに 34%。水平に近い視線は t² 寄りの1区間。
- 積分は区間ごとに解析解（1−e^(−σΔs)）。step が粗くてもエネルギーは破綻しない。transmittance が 0.004 を切ったら打ち切る。
- 各 step で CSM を1 tap（硬い比較、PCF なし）と雲の影を1回。光芒の縁の粒は TAA だけで均す。
- 段: 軽量 14（1/3 解像度）、高 28、最高 44、極 80（full-res）。

### 6-3 媒質は4種を1回の march で
- 高度で減る霞（exp）、地形に沿う朝霧、硝煙、土煙。σ を足し、散乱色は σ の加重平均。
- 朝霧は地形の低周波の高さを基準にし、上面を 760 m と 170 m の 3D ノイズで凹凸させる。谷に溜まって見える。
- 位相関数は HG を2つ（g=0.62 を 65%、−0.15 を 35%）。逆光で霧が明るく、順光でも消えない。

### 6-4 硝煙
- 2048×1306 RGBA16F の俯瞰 splat map に、煙の粒を加算で描く。R＝量、G＝量×高さ、B＝量×厚み、A＝土煙。march 中に「高さの平均と厚み」のガウス柱へ復元する。
- つまり 2.5D。1地点に層は1つで、上下に分かれた煙は作れない。その代わり粒の数は march の cost に影響しない。
- 形は 3D ノイズ 120／37／15／6.5 m の4 octave を smoothstep で切り出す。煙の濃い所と抜けた所がはっきり分かれる。
- 自己影は太陽側へ 7 m と 28 m の2点だけ。

### 6-5〜6-7 雲
- 高度 1500〜2800 m。霧と同じパスで、空の画素だけ 24 steps（最大 14 km）。
- 密度: 64³ RGBA8 の 3D ノイズ1枚を 7800 m（形）、2700 m（うねり）、620 m（Worley で縁を削る）の3回引く。weather map は無く、雲量はしきい値1つ。
- 太陽へは 4 taps（60／145／400／825 m）。減衰は exp(−0.011·od)＋0.28·exp(−0.0028·od) の2段で、多重散乱の代わり。
- 位相は HG g=0.72 と −0.2。powder 項は光学的深さではなく、その点の密度から作る近似。
- 出る画: 縁が光り、底が沈む積雲。Worley が1 octave なので、近くで見る細かい房は無い。24 steps で 1300 m の厚みを切る粒は TAA が均す。

### 6-8 雲の影
- 地表の点から太陽へ高度 2050 m まで伸ばし、密度を1回引くだけ（ノイズ 2 taps）。shadow map は持たない。lighting でも霧の中でも同じ関数を使う。

### 6-9 upsample
- full-res の画素ごとに half-res の4点を引き、bilinear の重みを (0.02＋|Δz|/z) で割る joint bilateral。
- 4点とも奥行きが違う細い槍の先や旗竿の縁では、重みが潰れて背景の霧が乗る。
- 4K では全パスで最も重い組。盆地の全景で 21 ms、乱戦で 14 ms（RTX 4070 Ti、ほかの作業と並行した計測）。

## 巻7　ポストプロセス

### 7-1 TAA
- jitter は Halton(2,3) の16点。history は RGBA16F 2枚を交互に使う。
- 3×3 を max(RGB) で tonemap してから YCoCg に移し、平均±1.25σ の箱へ history を clip（中心へ向けて切る variance clipping）。
- history は Catmull-Rom 5 taps。速度は 3×3 で最も手前の画素の物を使う（輪郭の外側1 px まで dilate）。
- ブレンド率 0.085、静止時 0.045。画面上の速さに応じ、24 px/frame で 0.22 まで上げる。
- disocclusion の判定も reactive mask も無い。clip だけが頼り。
- 出る画: 静止すると 20 フレーム強で影・AO・霧の粒が全部消える。槍の林を横へ流すと、線の後ろに薄い尾が残る。

### 7-2 ノイズを TAA に集める設計
- AO、PCSS、contact shadow、霧、雲、CSM の段の境目、DOF、motion blur の8か所が同じ IGN（64フレーム周期、1フレームに 5.588 px ずらす）を使う。空間 denoise のパスは一つも無い。
- 利点は、ブラーの分の時間と滲みが無いこと。欠点は、TAA が reset するカットの直後の数フレームに、全部の粒が同時に出ること。

### 7-3 motion blur
- full-res、11 taps。最大で画面高さの 3.5%（1080p で 38 px）。0.8 px 未満は素通し。
- TileMax／NeighborMax の代わりに、周囲8点（高さの 0.7% と 1.6% の2重の輪）から、手前にある速い動きを拾う。刀や馬の外側へもぶれが出る。
- シャッターは 10.5 ms 固定（60 fps で約 0.63 フレーム分）。フレームレートが落ちても、ぶれの長さが伸びすぎない。

### 7-4 DOF
- full-res の1パス gather。40 taps の Vogel disk を IGN で回転。CoC の上限は高さの 1.4%（1080p で 15 px）だが、実際の絞りは 0.24〜0.40 なので 3.6〜6 px に収まる。弱いぼけでも 40 taps を全画素で引くのが無駄（4K で 1.5〜3 ms）。
- 各 tap は「その点の CoC が自分まで届くか」で重み付け。奥の画素は自分の CoC の 1.5 倍までに抑え、ピントの合った人の縁へ背景が滲むのを防ぐ。
- 前ボケと後ボケの層は分けない。大きな前ボケの縁は硬い。
- 明るい画素の重みを最大 1.7 倍にして、玉ボケを出す。

### 7-5 bloom
- 6段の down（3×3 tent、間隔 1.2 px）と5段の up（3×3 tent、×0.92 で加算）。しきい値なし。最後に 1/6 して 7.5% 混ぜる。
- 1段目だけ各 tap を 1/(1+max(RGB)) で重み付けし、1 px の輝点のちらつきを抑える。13 taps の down ではないので、最小段では格子がわずかに出る。

### 7-6 自動露出
- histogram も compute も無い。bloom の5段目（1/32）を 8×8 点で引き、中央重みの log 平均。key 0.165、露出は 0.04〜0.55 に clamp。1×1 の texture 2枚を交互に使い、時定数は約 0.6 秒。GPU から読み戻さない。

### 7-7 仕上げ
- 1パスで sharpen（十字4点、強さ 0.55、近傍の min×0.85〜max×1.12 に clamp）→ bloom → 露出 → vignette → 彩度 1.10 → 0.18 を支点に contrast 1.13 → ACES（Hill の当てはめ）→ 1/2.2 乗（sRGB の折れ線ではない）→ IGN の dither ±1.25/255。
- TAA の甘さはこの sharpen で戻している。clamp があるので、白い縁取りは出にくい。

### この5巻で面白い所
- 空間 denoise を一つも持たず、8つの確率的サンプリングを TAA 1つに預けていること。
- 人の影が CSM の texel を下回る距離で、メッシュの影から「1人1点の capsule」に切り替えること。
- cubemap・SSR・probe・SH を一つも持たず、映り込みと環境光を sky LUT と解析式だけで済ませていること。
