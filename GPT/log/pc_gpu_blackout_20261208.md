# 12月8日朝の画面暗転

タイピングソフト使用中、8時前後に2回、画面が数秒から数十秒暗転して復帰したとの申告。時刻は日本時間。

- 7:30〜8:30のWindowsシステムログは0件。アプリケーションログにもGPUのタイムアウト、デスクトップ描画のクラッシュ、該当するエラー報告は見つからなかった。同日3:15台と4:15台にはスリープ関連イベントがある。AC電源時の設定は無操作20分で画面消灯、60分でスリープ。今朝8時の現象をPC全体のスリープで説明する根拠は乏しい。
- 11月19日7:32には、GPUのタイムアウトから回復できず再起動した記録がある。Windowsエラー報告の停止コードは `0x116 VIDEO_TDR_FAILURE`、モジュールは `nvlddmkm.sys`。今朝も同じ原因だったかは未確定。
- GeForce RTX 4070 Ti、ドライバー610.88。調査時の専用メモリはNVIDIA計測で4,061 MiB / 12,282 MiB、Windowsのアダプター全体でも約4 GiB。プロセス別ではデスクトップ ウィンドウ マネージャーが295,330 MiBと出ており、物理VRAMの実使用量としては解釈できない。以前に観測された8 GB超の時刻・内訳と、暗転時の使用量は不明。
- 次に暗転した際は、音とキー入力が続くか、モニターが「信号なし」と表示するか、全画面の切り替えと重なるかを確認する。タイピングソフトの通常ウィンドウと全画面で発生条件を比較できる。

参考資料はMicrosoftの[GPUタイムアウトと回復](https://learn.microsoft.com/en-us/windows-hardware/drivers/display/timeout-detection-and-recovery)と[プロセス別GPUメモリカウンターの誤表示](https://learn.microsoft.com/en-us/troubleshoot/windows-client/performance/gpu-process-memory-counters-report-wrong-value)。
