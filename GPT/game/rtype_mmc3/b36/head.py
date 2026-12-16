"""ボスの開閉を背景に合成し、緑色と右端の明部をOAMに残す。"""

import numpy as np


def install(p, at, put, code):
    raw = np.frombuffer(p, "u1", offset=524304).reshape(256, 64, 16)
    bits = np.unpackbits(raw.reshape(256, 64, 2, 8, 1), axis=4)
    ch = bits[:, :, 0] + 2 * bits[:, :, 1]
    nt = np.frombuffer(p, "u1", 960, at(4, 0x82A8)).reshape(30, 32)
    a = np.frombuffer(p, "u1", 64, at(4, 0x8668))
    bg = np.vstack(
        [
            np.hstack([ch[16 if y == 14 else 17, nt[y, x] - 64] for x in range(23, 27)])
            for y in range(14, 18)
        ]
    )
    attrs = np.array(
        [
            [
                (a[y // 4 * 8 + x // 4] >> (y % 4 // 2 * 4 + x % 4 // 2 * 2)) & 3
                for x in range(23, 27)
            ]
            for y in range(14, 18)
        ]
    )
    pal = attrs.repeat(8, 0).repeat(8, 1)
    assert np.all(pal > 0)
    z = p[at(32, 0x8000) : at(33, 0x8000)]
    # 全157姿勢の胴体・尻尾と反射の字形を除いた、2帯のR3の空き番号。
    # R5は泡の通過時に書き換わるため使わない。
    ids = {
        16: iter([70, 74, 77, 81, 99, 104]),
        17: iter(
            [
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
            ]
        ),
    }
    tiles = {}
    table = bytearray(nt[14:18, 23:27].tobytes())
    for k in range(6):
        start = z[0xE50 + k] + 256 * z[0xE56 + k]
        loc = start - 0x8000
        picture = bg.copy()
        overlay = bytearray()
        while z[loc] == 224:
            y, idx, x = [z[loc + i] for i in [6, 11, 16]]
            n = 35 if z[loc + 21] == 201 else 29
            if n == 35 or (x == 202 and y in (113, 121)):
                overlay.extend(z[loc : loc + n])
            else:
                sy, sx = y + 1 - 112, x - 184
                pixels = ch[10 + idx // 64, idx % 64]
                area = picture[sy : sy + 8, sx : sx + 8]
                region = pal[sy : sy + 8, sx : sx + 8]
                for b in (1, 2, 3):
                    for c in (1, 2, 3):
                        area[(region == b) & (pixels == c)] = (
                            (1, 1, 3),
                            (1, 2, 3),
                            (1, 1, 3),
                        )[b - 1][c - 1]
            loc += n
        assert z[loc] == 96
        put(p, 32, start, overlay + b"\x60")
        for y in range(0, 32, 8):
            for x in range(0, 32, 8):
                v = picture[y : y + 8, x : x + 8]
                if np.array_equal(v, bg[y : y + 8, x : x + 8]):
                    table.append(nt[14 + y // 8, 23 + x // 8])
                    continue
                tile = np.packbits(np.vstack([v & 1, v >> 1]), axis=1).flatten()
                page = 16 if y == 0 else 17
                key = page, tile.tobytes()
                if key not in tiles:
                    t = next(ids[page])
                    raw[page, t - 64] = tile
                    tiles[key] = t
                table.append(tiles[key])
    put(p, 4, 0x9F00, table)
    put(p, 4, 0x9E1A, code("head", 0x9E1A, 0x9F00))
    put(
        p,
        1,
        0xB038,
        "a537 f018 a904 8d0180 201a9e f009 20009c 8d0180 200ab1 a900 8d0180 4cc1d2",
    )
