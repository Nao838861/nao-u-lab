# ファミコンでR-TYPE　その2　MMC3で動いてしまった

[本編](file:///C:/Users/owner/Videos/R-Type/episode2/v2/R-Type_02_MMC3.mp4) ・ [冒頭](file:///C:/Users/owner/Videos/R-Type/episode2/v2/Opening.mp4) ・ [爪の境目から差分まで](file:///C:/Users/owner/Videos/R-Type/episode2/v2/Palette.mp4) ・ [回転リング 52秒](file:///C:/Users/owner/Videos/R-Type/episode2/v2/Ring.mp4) ・ [撃破から締めまで](file:///C:/Users/owner/Videos/R-Type/episode2/v2/Ending.mp4) ・ [台本](台本.txt)

第2稿は9分31秒067、1920×1080、60fps。9章、38カット、122台詞。日本語字幕焼き込みと同内容のSRTを付けた。開発中のB25・B26、仕上げのB36-BlueはいずれもMesen収録。その1のMMC5版と同じ声と速度を使う。実機での検証、2面以降の容量見積もりは含まない。

| 本編 | 内容 |
|---|---|
| 00:00 | 反射レーザーの映像からMMC3版だと明かす |
| 00:28 | 同じコマの書き込み26マスと最終値が変わった3マス。直線を使った模式図と、離れたマスの転送時間 |
| 01:40 | 前回の合成タイルと、黒を消すと同じグレーになる壁 |
| 02:55 | 弧の部品39枠。芯の水色が隣のマスにも及ぶ仕組み |
| 04:04 | 右の輪が切れるB25。更新2423の16×16ドットを拡大してB26に切り替える |
| 05:26 | 37候補から34を保持。描画3と復元1。624バイトの絵と約56 KBのコード・表 |
| 06:39 | 前回の専用ROMの12枚を使い5コマ目を選ぶ手順を比較。プレイ場面はB36 |
| 07:31 | 泡と尻尾の色、コアの背景合成。08:26から等速の撃破場面 |
| 08:44 | 前回の約1.72 MBと今回の768 KBを比較。MMC5での応用の可能性とクリア画面 |

[構成プレビュー](構成.html)と[計測メモ](構成メモ.md)は制作前の案。完成尺と仮の章時刻は異なる。比較を読める長さと、音声なしで実演を見る間を優先した。更新2423の37マスは転送リストの集計として表示し、実座標への重ね合わせとは区別した。

## 第2稿での変更

6分49秒からの回転リングで、MMC5の拡張属性モードで1マスごとに選べる16,384種類（タイル番号256通り × ExRAMのバンク指定64通り）と、輪全体を一斉に切り替える4通り（$5130の上位バンク指定2ビット）を別々に図解した。[NESdevのMMC5仕様](https://www.nesdev.org/wiki/MMC5)

その1の専用ROMの収録では、4コマ目を表示中のフレーム505〜507にExRAMを69、68、68マス更新した。右の黄色はその1の demo/waves.json にある更新位置の累計で、合計205マスはこの収録例の値。左は4コマ目のまま待ち、最後に5コマ目に進む。

## 再生成

その1と同じ作業環境を使用する。作業場所はこのフォルダ。Python、FFmpeg、edge-tts、PyAV、numpy、Pillow、scipy、Noto Sans JP BoldとConsolasのフォント、容量削減版の素材とその1のv13、MMC3の各収録・ROMがローカルに必要。録画と書き出した動画、音声キャッシュはGitの対象外。

```powershell
python -X utf8 episode.py
python -X utf8 picture.py
python -X utf8 finish.py
python -X utf8 check.py
```

- 音声用の入力だけをedge-ttsで合成し、ピッチを保って1.1倍にする。素材と中間ファイルの処理はローカル。中間ファイルは既定で `%TEMP%\naou_rtype2_v2`。出力先は `%USERPROFILE%\Videos\R-Type\episode2\v2`。別の場所を使うときは環境変数 `RT2_WORK` と `RT2_OUTPUT` で指定する。
- 映像だけの変更なら `python -X utf8 picture.py edge conflict repair` のように指定してから `python -X utf8 finish.py join`。台詞や尺を変えたときは進行バーと音楽も作り直す。
- check.py は本編と抜粋の長さ、章位置、台詞の音声波形、全フレームのデコードを検査し、作業フォルダに各台詞の確認用一覧を作る。
