"""B34の判定と表示順を保ちながら、1面で負荷の高いループを短縮する。"""

import hashlib
import sys
from pathlib import Path

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b31"))
from edge import asm

BASES = {
    "laser": "36c65135b718506a157399d88105827e512609a7c59e61fe50bcff4edbec77f1",
    "uniform": "53e0842cbe2920b5574d07a4d1c90c3a8d3a0686613dac9960bcc646dfa2116b",
}


def at(b, a):
    return 16 + b * 8192 + (a & 8191)


def patch(p, b, a, data):
    i = at(b, a)
    assert (a & 8191) + len(data) <= 8192
    p[i : i + len(data)] = data


def code(name, addr, limit):
    z = asm("b35" + name, (src / (name + ".s")).read_text("utf8"), addr)
    assert len(z) <= limit - addr, (name, len(z), limit - addr)
    return z


def tail(p):
    # バンク58の節の並びは撃破時の爆発にも使うため、座標をそのまま残す。
    i = at(58, 0x8000)
    raw = p[i : i + 157 * 38]
    assert (
        hashlib.sha256(raw).hexdigest()
        == "ded9cb5abec9fd08279da068a922c271faba8bb328a1b1ba2c20d40e1fd73fbd"
    )
    assert min(raw[1::2]) > 10 and max(raw[1::2]) < 245
    assert min(raw[::2]) > 4 and max(raw[::2]) < 251
    assert max(p[i + 0x1AC5 : i + 0x1AD9]) == 4
    assert p[i + 0x174E : i + 0x1800] == b"\xff" * 178
    for n in range(157):
        row = raw[n * 38 : (n + 1) * 38]
        p[i + 0x174E + n] = min(row[::2]) - 4
        p[i + 0x193A + n] = min(row[1::2])
        p[i + 0x19D7 + n] = max(row[1::2]) + 10
    assert p[i + 0x1B00 : i + 0x1B03] == bytes.fromhex("20479a")
    assert p[i + 0x1F8B : i + 0x2000] == b"\xff" * 117
    patch(p, 58, 0x9B00, bytes.fromhex("208b9f"))
    patch(p, 58, 0x9F8B, code("tail", 0x9F8B, 0xA000))


def corridor(p):
    right = code("right", 0x946C, 0x94AB)
    locations = [0x8D41, 0x9EC6, 0x909A, 0x9F50, 0x9F16, 0x9EBE, 0x9F40, 0x9F14]
    for b in range(42, 50):
        i = at(b, 0x8000)
        address = locations[b - 42]
        clip = asm(
            "clip" + str(b),
            (src / "clip.s").read_text("utf8").replace("ORIGIN", f"${address:04x}"),
            address,
        )
        assert len(clip) <= 176 and clip[24:27] == bytes.fromhex("4cfd92")
        a = at(b, address)
        assert p[a : a + len(clip)] == b"\xff" * len(clip)
        assert p[i + 0x11A8 : i + 0x1216] == b"\xff" * (0x1216 - 0x11A8)
        assert p[i + 0x1289 : i + 0x128F] == bytes.fromhex("a5d3 c91a b05b")
        assert p[i + 0x130D : i + 0x1312] == bytes.fromhex("a6c8 6cd600")
        # 下壁に掛かるときの追加経路。列102以降に床の砲台がないことと上壁の範囲を検査する。
        assert not any(p[at(1, 0xAE8E + 102) : at(1, 0xAE8E + 172)])
        assert max(p[i + 0x14AB + 102 : i + 0x14AB + 172]) <= 15
        assert p[i + 0x12A1 : i + 0x12A4] == bytes.fromhex("b047a8")
        guard = bytes.fromhex("d90086 900c c066 900b c90f 9007 c915 b003 4ca392 4cea92")
        assert p[i + 0x7C : i + 0x7C + len(guard)] == b"\xff" * len(guard)
        patch(p, b, 0x807C, guard)
        patch(p, b, 0x9289, bytes.fromhex("4c8f92"))
        patch(p, b, 0x929E, bytes.fromhex("4c7c80"))
        patch(p, b, 0x92E6, b"\x4c" + address.to_bytes(2, "little"))
        patch(p, b, 0x930D, b"\x4c" + (address + 27).to_bytes(2, "little"))
        patch(p, b, address, clip)
        assert p[i + 0x146C : i + 0x14AB] == b"\xff" * 63
        patch(p, b, 0x946C, right)
        for k in range(4):
            j = (
                i
                + int.from_bytes(p[i + 48 + 2 * k : i + 50 + 2 * k], "little")
                - 0x8000
            )
            tiles = []
            while p[j] != 96:
                assert p[j + 30] == 169 and p[j + 32] == 32
                tiles.append(p[j + 31])
                j += 35
            assert 0 < len(tiles) <= 24
            patch(p, b, 0x91A8 + 24 * k, bytes(tiles))
    # $8419のJMPで飛ばす旧ループ跡へ対空の末尾を16バイト前詰め。
    i = at(3, 0x8000)
    assert p[i + 0x419 : i + 0x41C] == bytes.fromhex("4c3d84")
    patch(p, 3, 0x842D, p[i + 0x43D : i + 0x458])
    for j in (0x3D7, 0x408, 0x41A):
        p[i + j] -= 16
    for b, addr in [(62, 0xD19F), (3, 0x9358)]:
        assert p[at(b, addr) : at(b, addr) + 3] == bytes.fromhex("205884")
        patch(p, b, addr, bytes.fromhex("204884"))
    patch(p, 3, 0x8448, code("reflect", 0x8448, 0x84D0))
    # 画面内の列$ccをそのままワールド座標へ。$c3は$1cの下位5ビット。
    assert p[i + 0x1227 : i + 0x1233] == bytes.fromhex("a5b038e5c3291f186d1c00aa")
    patch(p, 3, 0x9227, bytes.fromhex("a5cc18651caa4c3392"))


def build(raw):
    p = bytearray(raw)
    tail(p)
    corridor(p)
    return p


if __name__ == "__main__":
    for tag, sha in BASES.items():
        raw = Path(f"b34{tag}.nes").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == sha
        p = build(raw)
        assert p[524304:] == raw[524304:] and len(p) == 786448
        Path(f"b35{tag}.nes").write_bytes(p)
        print(tag, hashlib.sha256(p).hexdigest())
