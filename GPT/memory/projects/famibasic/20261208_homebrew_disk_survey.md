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
