"""B39のコアを全てBGへ移す。素材は提供されたPRG736の同一入力で採取する。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b39"))
from build39 import asm, decode, pos, poses
from check39 import frames, load, pixels

bases = json.loads((src.parent / "b39/results39.json").read_text("utf8"))
refsha = "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"


def art():
    assert hashlib.sha256(Path("ref.nes").read_bytes()).hexdigest() == refsha
    u = np.arange(4379, 5477)
    b = load(Path("bestb39laser"))
    assert np.array_equal(load(Path("bestref"))[:5477, 3:18], b[:5477, 3:18])
    raw = frames(Path("bestref"), set(u))
    # MMC5の胴体の原点は右に2ドット。飛び道具の影響を避けるため各画素の最頻色を採用。
    samples = np.stack([pixels(raw[n])[112:136, 186:210] for n in u])
    states = b[u - 2, 30] + 3 * b[u - 2, 31]
    colors = np.array(
        [
            list(bytes.fromhex(c))
            for c in [
                "000000",
                "561d00",
                "b53120",
                "fe8170",
                "f7d8a5",
                "adadad",
                "388700",
            ]
        ]
    )
    voted = []
    for state in range(10):
        rows = samples[states == state]
        assert len(rows) >= 10
        scores = np.array([(rows == rgb).all(3).sum(0) for rgb in colors])
        assert scores.max(0).min() > 0
        voted.append(scores.argmax(0))
    return np.stack(voted)


def build(raw, images):
    p = bytearray(raw)
    ch = decode(p)
    t, pg, _, attr = poses(p)

    def put(bank, addr, data):
        start = pos(bank, addr)
        p[start : start + len(data)] = data

    def tile(page, i, v):
        start = 524304 + int(page) * 1024 + int(i % 64) * 16
        p[start : start + 16] = np.packbits(
            np.vstack([v & 1, v >> 1]), axis=1
        ).tobytes()

    assert p[pos(1, 0xA87C) : pos(1, 0xA881)] == bytes.fromhex("a63c acf063")
    put(1, 0xA87C, b"\x60")
    # パレット0の暗灰を緑に振り替える。レーザー・泡・尾の3組は保持。
    y, x = np.indices((30, 32))
    pal = (attr[:, y // 4 * 8 + x // 4] >> ((x & 2) + 2 * (y & 2))) & 3
    dark = (pal == 0) & (ch[pg, t % 64] == 1).any((3, 4))
    for page, idx in set(zip(pg[dark], t[dark])):
        z = ch[page, idx % 64]
        # 床と右側の肉が同じタイルを使う。床の方だけ元からある空白に差し替える。
        if (page, idx) == (19, 240):
            assert np.all(t[:, 25, 11] == idx) and not ch[19, 0].any()
            put(4, 0x82A8 + 25 * 32 + 11, bytes([192]))
            continue
        tile(page, idx, np.where(z == 1, 0, z))
        for duplicate, source in enumerate([128, 15, 16, 17, 94, 18, 19], 234):
            if page == source and np.array_equal(z, ch[duplicate, idx % 64]):
                tile(duplicate, idx, np.where(z == 1, 0, z))
    assert p[pos(4, 0x8299)] == 45
    p[pos(4, 0x8299)] = 25
    assert np.all(attr[:, 30] == 153) and np.all(attr[:, 38] == 26)
    assert not np.any(t[:, 14:17, 23:26] != t[0, 14:17, 23:26])
    original = np.frombuffer(raw, "u1", 16, pos(4, 0x9F00)).reshape(4, 4)
    slots = {
        16: [70, 74, 77, 81, 99, 104],
        17: [
            70,
            71,
            72,
            74,
            75,
            77,
            78,
            79,
            80,
            81,
            83,
            84,
            87,
            88,
            92,
            93,
            94,
            99,
            101,
            102,
            103,
            105,
            106,
            108,
            113,
            115,
            116,
            117,
            120,
            121,
            123,
        ],
    }
    # 透明、暗赤、赤、桃、クリーム、灰、緑
    inks = np.array(
        [
            [0, 0, 2, 2, 3, 2, 1],
            [0, 0, 1, 1, 3, 3, 1],
            [0, 1, 2, 3, 3, 3, 1],
            [0, 0, 1, 3, 3, 3, 1],
        ],
        "u1",
    )
    tab = np.tile(original, (10, 1, 1))
    candidates = {16: [], 17: []}
    for k, im in enumerate(images):
        # 上の区画は赤い外殻が目立つ間は赤、下は開いたときに緑を出す。
        upper = k in (5, 7, 8, 9)
        lower = k >= 3
        tab[k, 3, :2] = [137 if upper else 153, 24 if lower else 26]
        if not k:
            continue
        for j, i in np.ndindex(3, 3):
            if (j, i) == (2, 0):
                continue  # 反射レーザーの通り道
            active = upper if j < 2 else lower
            page = 16 if j == 0 else 17
            base = ch[page, original[j, i] % 64]
            b = pal[0, j + 14, i + 23]
            if active and i:
                b = 0
            sl = np.s_[8 * j : 8 * j + 8, 8 * i : 8 * i + 8]
            z = inks[b, im[sl]]
            if not active or not i:
                z = np.where(im[sl] == images[0][sl], base, z)
                if b == 1:
                    z = np.where(im[sl] == 6, 0, z)
            candidates[page].append(((k, j, i), z, base))
    # 既存の静止絵と近いものを優先して共用し、空きCHR内に収める。
    for page, items in candidates.items():
        available = slots[page]
        assert not set(available).intersection(t[pg == page])
        choices = {int(original[j, i]): base for (_, j, i), _, base in items}

        def nearest(z, choices=choices):
            return min((int((z != v).sum()), key) for key, v in choices.items())

        for idx in available:
            dist, m = max((nearest(z)[0], m) for m, (_, z, _) in enumerate(items))
            if dist == 0:
                break
            z = items[m][1]
            choices[idx] = z
            tile(page, idx, z)
        errors = []
        for loc, z, _ in items:
            diff, tab[loc] = nearest(z)
            errors.append(diff)
        print(page, "max/sum", max(errors), sum(errors))
    put(4, 0x9F00, tab.tobytes())
    code = asm("core40", (src / "core.s").read_text("utf8"), 0x9E1A)
    assert len(code) <= 0x9F00 - 0x9E1A
    put(4, 0x9E1A, code)
    assert len(p) == 786448 and p[:16] == raw[:16]
    return p


if __name__ == "__main__":
    images = art()
    for tag in ("laser", "uniform"):
        raw = Path(f"b39{tag}.nes").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == bases[tag]
        rom = build(raw, images)
        Path(f"b40{tag}.nes").write_bytes(rom)
        print(tag, hashlib.sha256(rom).hexdigest())
