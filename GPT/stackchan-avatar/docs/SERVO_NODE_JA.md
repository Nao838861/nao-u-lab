# サーボ端末（M5StickC / ATOM + 8Servos HAT）

M5StickC や ATOM Lite に 8Servos HAT をつなぎ、Wi-Fi 経由でスタックちゃんの PC サーバから
サーボを動かす仕組み。レゴの腕や車を、操作画面のスライダー・登録した動き・会話から動かせる。

```
声・カメラ → スタックちゃん → PCサーバ(LLM) ─┬→ スタックちゃんの首
                                              ├→ StickC + 8Servos HAT（例: 腕）
                                              └→ ATOM + Atom Mate + 8Servos HAT（例: 車）
```

## 配線

| 端末 | HAT のつなぎ方 | I2C |
|---|---|---|
| M5StickC / StickC Plus | HAT を直接挿す | SDA=G0, SCL=G26 |
| ATOM Lite / Matrix | Atom Mate（AtomHat）に HAT を挿す | SDA=G19, SCL=G22 |

- HAT の版はファームが自動で判定する（v1.1 = 0x36、旧版 = 0x38）。
- サーボの電源は HAT の 16340 電池だけ。HAT の電源スイッチを ON にしておく。
- StickC に挿した HAT の電池は、StickC の USB 充電で一緒に充電される（HAT の BAT ピンが
  StickC の内蔵電池と並列）。ATOM 側では充電されないので、減ったら StickC 側と入れ替える。
- ATOM の 5V を HAT の BAT ピンへ直結しないこと（リチウム電池へ 5V がかかる）。

## 書き込み

Wi-Fi と PC のアドレスは、スタックちゃん本体と同じ `stackchan.local.json` を使う。
アプリのフォルダで実行する。

```powershell
.stackchan-venv\Scripts\python.exe scripts\servo_node.py upload --board stickc --port COM5
.stackchan-venv\Scripts\python.exe scripts\servo_node.py upload --board atom   --port COM5
```

- ビルドの作業場所は `%LOCALAPPDATA%\StackChan\servo-node-pio`（数百MB）。
- アプリ領域は OTA なしの 3MB（`huge_app.csv`）。

## 端末の表示とボタン

- StickC は診断画面で起動する。側面の B を短く押すと、端末ID、IP、PC 接続、HAT の版、サーボの制御状態、推定残量を表示する。もう一度押すと診断画面に戻る。
- ATOM: LED で表示。赤 = Wi-Fi 待ち、黄 = PC 待ち、紫 = HAT なし、緑 = 接続中、青 = 動作中。
- 本体ボタン: 押すたびに「全チャンネルを中央（1500µs）にして電源 ON」と「電源 OFF」を切り替える。
  PC なしで配線とサーボを確かめるのに使う。

### StickC の電池とサーボの診断（0.1.1）

1. 電源を切って配線を確認する。旧型は[メーカーのピン配置図](https://docs.m5stack.com/ja/hat/hat-8servos)の S が信号、V が電源、G が GND。ON/OFF スイッチ付近の RGB LED はプログラム制御用で、充電表示としては使えない。
2. 可動部の負荷を外し、HAT の物理スイッチを ON にする。`PC:OK` はサーバーに接続済み。`HAT:38` は旧型、`36` は v1.1、`--` は未検出。検出は起動時と未検出時に行う。旧型の給電は物理スイッチで確認する。
3. 操作画面の CH1 を少し動かして離す。画面の `CH1 1600us ACK` は I2C 書き込み成功、`ERR` は失敗。末尾の番号は書き込みのたびに進む。ACK は実際の給電や回転を保証しない。回転型は試したら停止値に戻す。
4. `BAT` は本体の電池端子電圧、`IN` は充電電流、`OUT` は放電電流、`USB` は入力電圧・電流。`DET` は電池検出、`CHG` は充電中。B 長押しで電圧を RAM に記録し、`REF` の右に現在との差を mV で表示する。再起動で消える。

USB シリアルは 115200 bps。0.5 秒ごとの `BAT,起動後ms,電池V,充電mA,放電mA,USB電圧V,USB電流mA,USB検出,充電中,電池検出` と、受信時の `RX move`、パルス書き込み結果を記録できる。AXP192 の読み出し失敗は `BAT,ERROR,AXP192`。電圧は共通端子での測定なので、内蔵電池と HAT の個別の容量や健全性は判定できない。充電設定は既存の M5Unified 初期化のまま。

異常な発熱、膨張、被覆の破れがある電池は使用・充電を中止する。電池の交換は USB を外し電源を切って行う。旧型には逆接保護がない。

## 安全のしくみ

- PC から操作中に 3 秒間通信が途絶えると、端末はサーボの電源を切る（v1.1 の HAT のみ。
  旧版は HAT のスイッチで切る）。
- 電源 ON 直後はサーボの実際の位置が分からないため、最初の命令だけは補間せずに直接動く。
  レゴをつなぐ前に、スライダーで基準の角度を確かめる。
- 設定した関節は、`min_deg`〜`max_deg` の外へは動かない（会話からの指示も含む）。
- 回転（continuous）サーボは、動きの最後に必ず停止させる。会話から直接回し続けることはできない。

## 関節と動きの設定（`servo_nodes.json`）

`servo_nodes.example.json` をコピーして `servo_nodes.json` を作る。保存すると再起動なしで反映され、
書き間違いがあれば操作画面に赤く表示される（その間は直前の正しい設定を使う）。

- `nodes.<名前>.id`: 端末の ID（操作画面と StickC の画面に出る）。
- `channels.<関節名>`: `ch`（1〜8、HAT の CH 表記と同じ）、`label`（日本語名）、
  `kind`（`position` = 角度、`continuous` = 回転）、`range_deg`（サーボの全可動角。180 や 270）、
  `min_deg` / `max_deg`（安全範囲）、`home_deg`（基準姿勢）、`invert`（向きの反転）、
  必要なら `min_us` / `max_us` / `stop_us`（パルス幅の調整）。
- `motions.<名前>`: `description` と `steps`。step は
  `{"move": {"<node>.<関節>": 値}, "ms": 時間}` か `{"wait_ms": 時間}`。
  値は角度（position）か速度 -100〜100（continuous）。

## 会話から使う

設定があると、LLM に次の道具が渡る（スタックちゃん本体が未接続でも使える）。

- `play_motion`: 登録した動きを 1〜3 回。
- `set_servo_pose`: 角度の関節を指定の角度へ（安全範囲へ自動で収める）。

## API

| 用途 | メソッド・パス |
|---|---|
| 端末の接続口 | WebSocket `/ws/servo-node` |
| 一覧と設定 | `GET /api/servo-nodes` |
| 生のパルス指定 | `POST /api/servo-nodes/{id または別名}/move` `{"moves":[{"ch":1,"us":1500,"ms":200}]}` |
| サーボ電源 | `POST /api/servo-nodes/{id}/power` `{"on":true}` |
| 動きの実行 | `POST /api/servo-motions/{名前}/play` `{"repetitions":1}` |
| 基準姿勢 | `POST /api/servo-home` |

操作系の API はこの PC からだけ受け付ける。
