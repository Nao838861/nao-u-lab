# 武将の表情（試し。本編では使っていない）

- `hyojo.mjs`：顔の筋肉の動き（FACS の Action Unit）11 種類を、共通の頭の座標で式に書いた物。顎の開きとまばたきは、元からある叫び（m4）とまばたき（m5）を使う。頂点の並びは全員同じなので、1 組の式が全員に効く。
- `hyojo_bu.mjs`：`lordKit` で組み上がった武将に表情を掛ける部分。CPU で位置と法線を書き替える（1 人 1 コマ 30〜70 ms。録画用）。

## 使い方（site の写しだけで）
1. 顔の直し（`tools/kao_ukita.json`）は、2026-12-28 に本体へ入れた。`kao_tameshi.py` を当てる必要は無い（もう一度は当たらない）。
2. `hyojo_bu.mjs` の `ATE` の 2 か所を、写しの `js/kao.js` の文字列に当てる（どちらも 1 回だけ現れる）。2 つの mjs は写しの `js/` に置く。
3. `prepKit` が作る形（`k.m.geometry`）を渡して `const o = tsukeru(lordKit, KIT.H, id, KIT.saihai, k.m.geometry)`。`BS = basis(KIT.H._kao)` は全員で 1 回だけ。
4. 毎コマ `ugokasu(o, BS, w)`。`w` は `HYO` の値を混ぜた物。数字＝両側、`L12`＝本人の左だけ、`J`＝顎、`Y`＝元の叫び、`B`＝まぶた（1 で閉じる、負で見開く）、`gx,gy`＝視線（度）。
5. `tsukeru` の後は、シェーダーの叫びとまばたきは効かない（m4・m5 を 0 にする）。影も同じ形から描く事。
