"""B25〜B30の転送コードをテーブルからたどり、旧版を外して10番を解放する。"""


def read_code(rom, pos):
    start = pos
    while rom[pos] != 0x60:
        op = rom[pos]
        assert op in (0xA9, 0xA2, 0xA0, 0x8D, 0x8E, 0x8C)
        if op < 0xA0:
            v = rom[pos + 1] + 256 * rom[pos + 2]
            assert v in (0x2006, 0x2007) or 0x600F <= v < 0x6033
        pos += 2 if op >= 0xA0 else 3
        assert pos - start <= 510
    return bytes(rom[start : pos + 1])


def pos(bank, a):
    return 16 + 8192 * bank + (a & 8191)


def tables(rom):
    for n, stride, start in [(157, 157, 0x809D), (640, 640, 0x9400)]:
        for i in range(n):
            if n == 640 and i % 128 >= 122:
                continue
            refs = tuple(pos(4, start + i + j * stride) for j in range(3))
            bank, lo, hi = (rom[x] for x in refs)
            a = lo + 256 * hi
            assert 0x8000 <= a < 0xA000
            z = read_code(rom, pos(bank, a))
            assert a + len(z) <= 0xA000
            yield refs, bank, a, z


def release(p, space):
    q = bytearray(p)
    index = list(tables(p))
    assert len(index) == 767
    live = {(b, a): code for _, b, a, code in index}
    # B30で属性転送を前置して54,55へコピーした10本の元位置。
    # それに加えてB27の再生成で残った10番の旧4本も検査。
    dead = {}
    for (b, _), code in live.items():
        if b in (54, 55):
            old = code[15:]
            i = p.index(old, 16, pos(54, 0))
            k, x = divmod(i - 16, 8192)
            dead[k, 0x8000 + x] = old
    assert len(dead) == 10
    a = 0x8000
    while a < 0x9FE6:
        code = read_code(p, pos(10, a))
        if (10, a) not in live:
            dead[10, a] = code
        a += len(code)
    assert a == 0x9FE6 and len(dead) == 14
    assert p[pos(10, a) : pos(11, 0)] == b"\xff" * 26
    for (b, a), code in dead.items():
        i = pos(b, a)
        assert read_code(p, i) == code
        assert all(
            k != b or x + len(z) <= a or a + len(code) <= x
            for (k, x), z in live.items()
        )
        q[i : i + len(code)] = b"\xff" * len(code)
    moved = {a: code for (b, a), code in live.items() if b == 10}
    assert len(moved) == 13 and sum(map(len, moved.values())) == 4664
    # 5,7,36の旧版跡、B25の口・泡、B26の描画ルーチン用領域の末尾、
    # 今回のマスク圧縮で空けた領域。連続FFの検索で自動決定しない。
    slots = [
        (5, 0x9ABF, 327),
        (7, 0x9945, 349),
        (36, 0x9820, 361),
        (32, 0x99D7, 1577),
        (36, 0x9DA6, 602),
        (42, 0x9C19, 999),
        (43, 0x9D54, 684),
    ]
    for b in (60, 61):
        x, _, n = space[str(b)]["ranges_inclusive"][-1]
        slots.append((b, int(x, 16), n))
    slots.sort(key=lambda z: z[2])
    changes = []
    for b, a, n in slots:
        assert q[pos(b, a) : pos(b, a) + n] == b"\xff" * n
        while True:
            fits = [j for j, code in moved.items() if len(code) <= n]
            if not fits:
                break
            j = max(fits, key=lambda j: len(moved[j]))
            code = moved.pop(j)
            i = pos(b, a)
            q[i : i + len(code)] = code
            for refs, bank, t, _ in index:
                if bank == 10 and t == j:
                    for off, val in zip(refs, [b, a & 255, a >> 8]):
                        q[off] = val
            changes.append([f"{j:04X}", b, f"{a:04X}", len(code)])
            a += len(code)
            n -= len(code)
    assert not moved, list(moved)
    q[pos(10, 0) : pos(11, 0)] = b"\xff" * 8192
    new = list(tables(q))
    assert [(r, z) for r, _, _, z in new] == [(r, z) for r, _, _, z in index]
    assert all(k != 10 for _, k, _, _ in new)
    return bytes(q), {"stale": sum(map(len, dead.values())), "relocations": changes}
