# R-Type MMC3版 N8Pro転送記録（2026-12-20）

依頼: dotsで話していた最新版のR-Type MMC3版をN8Proへ転送。

ダウンロードフォルダで見つかった `C:\Users\deep7\Downloads\RType-MMC3-B29-LaserThin.nes`（更新日時: 2026-12-20 16:19:31）を転送した。dotsの会話はブラウザ接続が利用できず直接照合できていないため、会話上の最新版であることは未確認。

- 接続: 公式edlink v1.0.0.2、COM3、EverDrive-N8 PRO。
- 転送先: `sd:/usb-games/RType-MMC3-B29-LaserThin.nes`
- ROM: 786448バイト、iNES mapper 4（MMC3）、PRG 512 KiB、CHR 256 KiB。
- SHA-256: `7900d5a31bca9c17f0d4db5ab74fdb47e70ddb5fb1ace9f64275a374c8e7d5f2`
- SDから `.tmp/rtype-b29-n8pro-readback.nes` へ読み戻し、元ROMとの全バイト一致を確認。
- ゲーム起動と実機画面は未検証。

転送後、ユーザーから「B40番があるっぽいが？」との指摘を受けた。B29を最新版として扱う根拠が不足していた。Downloads、Documents、C:\Homeblew、C:\AIを検索したが、B40のROMは見つからなかった。接続されたPagesのRType検索も該当なし。B40のROMまたはdotsの会話リンクを依頼し、最新版の転送は未完了。

## B40の転送完了

ユーザーが共有した開発履歴で、修正済みの最新版が12/18のB40と判明。その後、このPCのDownloadsに保存されたBlue/Aquaの両版をN8Proへ転送した。各786448バイト、iNES mapper 4（標準MMC3）。両方ともSDから読み戻し、元ROMとの全バイト一致を確認した。ゲーム起動と実機画面は未検証。

| 転送先 | SHA-256 |
|---|---|
| `sd:/usb-games/B40-Blue.nes` | `a2ffab193cebff20b2809dcdee2c6934494b3a7c22043ec45749213add826d93` |
| `sd:/usb-games/B40-Aqua.nes` | `8095cf86c03d50e41b1f58bedf33a8b88a0f0c33211701b5b625622701655554` |

推奨は背景の青を維持するBlue版。先に転送したB29もSD上に残っているため、B40のファイル名を選択する。
