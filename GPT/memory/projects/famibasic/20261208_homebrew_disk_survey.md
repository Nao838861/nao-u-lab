# HomeBrew の容量調査（2026年12月8日）

削除を伴わない調査。D:\HomeBrew 配下を走査し、リンク先にある node_modules 2件を除外した。読み取りエラーは0件。以下は論理サイズで、実際に解放されるディスク容量とは異なる。

| 整理候補 | GiB | 確認した内容 |
|---|---:|---|
| FamiBASIC_Turbo_main/build | 10.89 | qa が5.61、basic_only が3.39。Mesen.exe の30コピーは共通版と全件SHA-256が一致し、計1.97。edited_backups と audit_backups が混在する。 |
| FamiBASIC_Turbo_main/.tmp 内の登録作業ツリー14件の build | 7.59 | 最大は side_b_performance/build の4.94。計測CSV、テストROM、中間ファイルを含む。対象 build のGit追跡ファイルは0件。 |
| MonoSHSA1_4bpp60_20261010/build | 6.38 | mask_bounds_frames.bin が98本で2.76、条件別の同名試験ROMが165本で1.29。 |
| FxRacingWeb/build | 1.46 | ネイティブホストのコンパイル出力等。 |
| JudgeOfUltimate/faithful/build | 1.28 | 対戦分析のJSONなどの検証出力。 |

上位3箇所は互いに重複せず、合計24.86 GiB。FamiBASIC の .tmp 全体は11.97 GiBあり、登録作業ツリー16件中2件に未コミット変更（計6ファイル）がある。旧退避ZIPもあるため一括削除には適さない。MonoSH/tmp の3.26 GiBには元録画と編集・比較動画が混在する。全体で最大の単体ファイルは MonoSHFX2_audio_20261009 のGit履歴パックで約1.20 GiB。2 GiBを超える単体ファイルは見つからなかった。

## 整理結果

同日の依頼に基づき、旧検証結果を圧縮退避し、重複コピーとコンパイラの中間生成物を削除した。Dドライブ全体の空きは作業前の 67.27 GB から 88.22 GB へ増加した（差 20.95 GB）。

| 対象 | 整理したファイルの論理サイズ | 退避後のサイズ |
|---|---:|---:|
| FamiBASIC_Turbo_main | 12.79 GiB | 991.5 MiB |
| MonoSHSA1_4bpp60_20261010 | 5.87 GiB | 267.7 MiB |
| FxRacingWeb | 0.98 GiB | 0.0 MiB |
| JudgeOfUltimate | 0.87 GiB | 57.1 MiB |
| MonoSH | 0.09 GiB | 18.4 MiB |

FamiBASIC本体と旧作業ツリー内で共通版とハッシュが一致した Mesen.exe は54コピー。編集バックアップ、過去の退避記録、セーブ、Git作業ツリーを保持した。SA-1版の試験ROM164本は `build/cleanup_20261208/trial_roms.tar.xz` に元のパス付きで保存し、通常の起動先と現行ビルドROMを保持した。FxRacingWeb のネイティブホスト開発用の2つのGit作業場所を維持し、ビルド中間ファイルを整理した。JudgeOfUltimateは旧対戦分析JSON、MonoSHはデバッグシンボル3件を圧縮退避した。

各退避ZIPは `cleanup_20261208/outputs.zip`。FamiBASICとSA-1版は本体の `build`、JudgeOfUltimateは `faithful/build`、MonoSHは `tmp` にある。ZIP内の `manifest.json` は元のプロジェクト相対パス、SHA-256、ZIP内の保存先を対応付ける。退避先から読み戻して全内容を照合した。編集バックアップ・過去の退避物・MonoSHの動画について計1756ファイルのSHA-256が一致した。GitのHEAD、インデックスの登録内容、追跡ファイルの作業差分と未追跡ファイルの一覧も確認した。

圧縮中、別の作業でFamiBASICのmainが5aedcddからb67170bに進んだ。変更はメニュー表示名を定義する famibasic/project_templates.py の1件で、整理対象との重複はなかった。この更新を取り込んだ状態を基準に、削除直前と完了後のGit状態が一致することを確認した。
