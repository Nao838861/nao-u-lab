# ファミコンで R-TYPE　前編 MMC5

[本編 MP4](out/MMC5_01.mp4) ・ [字幕 SRT](out/MMC5_01.srt) ・ [編集台本](台本.txt)

11分09秒。実機録画から始め、最後だけ MMC3 B26 の Mesen 録画に切り替える。実機テイクの ROM 容量は未特定。容量と書き込みの集計は Mesen で確認した 13.75 Mbit 版による。旧作の MP4 と素材は上書きしない。

| 開始 | 内容 |
|---|---|
| 00:00 | 実機で見る反射レーザー、リング、ボスの尻尾 |
| 00:23 | 背景を書き換えられる時間 |
| 01:13 | 単色の対空レーザーと水色の芯、タイル番号とバンク |
| 03:31 | 書き込んだ26マスと、最終値が変わった3マス |
| 04:34 | スプライト試作、円環の周期、表と裏の参照先の移動 |
| 08:04 | 尻尾の157姿勢と専用の命令列 |
| 09:35 | 対空レーザーの合成パターンの参照範囲、ROM容量 |
| 10:32 | 反射レーザーの再掲、ExRAMを外す問い、後編予告 |

## 照合先

- 反射レーザーは旧制作フォルダの `rec/late_r/vid.txt` のフレーム2462と表示2463を使用。直前までの ExRAM の値を復元し、同じアドレスへの複数回の書き込みをまとめる。58回、26マス、最終値が異なる3マスという1コマの事例。3マスはいずれも後端。直進時の先頭と末尾の図は一般化した例で、全状況の保証ではない。
- 回転リングは `src/ringswap.json` の各フレームの位置を表示。63、65、64は各回のマス数で、3フレームの合計をユニークなタイル数とは扱わない。図の表と裏は参照するバンクの組を表す。
- 尻尾の例は `rec/boss3/vid.txt` の4321で $22F7〜$22FC に書いた値と表示4322を照合。実機のボス戦と試射モードの記録を区別する。
- 後編予告は [B26](../../game/rtype_mmc3/b26/README.md) の録画。後編では、差分を求める CPU 時間、地形の配色、転送上限も分けて検討する。B25 でも撃破できており、差分転送のみを移植成立の条件にしない。

## 再編集

Windows、Python 3.10、FFmpeg、Pillow、NumPy、SciPy、PyAV 17、edge-tts、Noto Sans JP Bold と Consolas Bold を使用。素材は既存の `Claude/video/rtype_mmc5/{rec,public,src}` と `GPT/game/rtype_mmc3/b26/capture/B26.mp4` が必要。素材、合成音、出力動画はローカルに置き、Git には編集用コードと台本を収録する。

このフォルダで実行する。音声のキャッシュがない台詞は edge-tts に読み上げ文を送信する。映像処理はローカルで行う。

```powershell
python -X utf8 voice.py
python -X utf8 render.py preview a
python -X utf8 render.py preview b
python -X utf8 render.py preview c
python -X utf8 render.py build all
python -X utf8 mix.py
```

映像だけを部分修正する例は `python -X utf8 render.py build writes delta compare recall` と `python -X utf8 mix.py join`。章内の尺を変えた場合は進行表示も変わるので全編を再生成する。台本のキーと台詞番号を使って映像や音の入る位置を決めている。行の増減時は対応箇所を確認する。

本編は字幕を焼き込み済み。SRT は再編集用。
