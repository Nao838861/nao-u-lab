"""B32の短い反射と壁際の補完スプライトに、後半BGの線幅を適用する。"""

import hashlib
from pathlib import Path


def build(tag, result, mix=False, uniform=False):
    old = Path(tag + ".nes").read_bytes()
    assert (
        hashlib.sha256(old).hexdigest()
        == {
            "b32laser": "41ee38e11be55b2427ea8068a25819e9bd5420b8ddb6ee2087581935450fc58a",
            "b32std": "fd1fea4a773bd1ecf4858ba31c1efac7f7fba476d8aaafcd168bc15d00bea0f7",
        }[tag]
    )
    p = bytearray(old)

    # BGとOAMのYはどちらもタイル座標×8。OAMの-1補正は描画側にある。
    # したがって水平線もBGのマスクをそのまま使い、旧スプライトの1行ずれを解消する。
    def tile(pg, n):
        return 524304 + 1024 * pg + 16 * n

    for j in range(3):
        src = tile(255, 59 + j)
        mask = p[src + 8 : src + 16]
        assert not any(p[src : src + 8])
        assert mask == p[tile(128, 55 + j) + 8 : tile(128, 55 + j) + 16]
        # 比較用の混色は各ドットの配置を固定し、フレーム間では切り替えない。
        low = (
            bytes(
                v & (0x55 if j < 2 or not y % 2 else 0xAA) for y, v in enumerate(mask)
            )
            if mix
            else bytes(8)
        )
        for pg in (3, 7):
            i = tile(pg, 16 + j)
            assert old[i : i + 16] == old[tile(7, 16 + j) : tile(7, 16 + j) + 16]
            p[i : i + 16] = low + mask
    if not mix:
        # SPR0色2 ($2C)。共有するパレットRAMを触らず、元の優先ビットは残す。
        for b, a, n, c in [
            (3, 0x9739, 5, 3),
            (40, 0x9A40, 66, 3),
            (60, 0x9ED0, 86, 35),
            (61, 0x9ED0, 86, 35),
        ]:
            start = 16 + b * 8192 + (a & 8191)
            code = bytes((0xA9, c, 0x9D, 2, 2))
            assert p.count(code, start, start + n) == 1
            i = p.index(code, start, start + n)
            p[i + 1] = c & 0xFC
    if uniform:
        # パレットの初期値、フェード、ボス用の2組。背景の青い点にも共有される。
        assert not mix
        for b, a in [
            (0, 2),
            (0, 10),
            (52, 0x9839),
            (52, 0x984A),
            (4, 0x829E),
            (4, 0x82A6),
        ]:
            i = 16 + 8192 * b + (a & 8191)
            assert p[i] == 0x21
            p[i] = 0x2C
    assert len(p) == 786448 and p[16 + 10 * 8192 : 16 + 11 * 8192] == b"\xff" * 8192
    assert p[tile(255, 0) :] == old[tile(255, 0) :]
    Path(result + ".nes").write_bytes(p)
    print(result, hashlib.sha256(p).hexdigest())


if __name__ == "__main__":
    build("b32laser", "b33laser")
    build("b32std", "b33std")
    build("b32laser", "b33mix", True)
    build("b32laser", "b33uniform", uniform=True)
