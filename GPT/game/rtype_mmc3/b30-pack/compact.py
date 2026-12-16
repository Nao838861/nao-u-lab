"""B30のボス戦マスクを、6502のページ越え条件を変えずに詰め直す。"""

import json
from hashlib import sha256
from pathlib import Path

from transfer import release

accepted = {
    "b30": "540e5fcbbda1703fc3717635e9207e15ea72882a6c843c33ad1de63820711eda",
    "pick": "9860d35ea070135dc18d6700573d1e5e08089c37a093623bea87c5eb35a98db9",
}


def loc(b, a):
    return 16 + 8192 * b + (a & 8191)


def get(p, b, a, n):
    i = loc(b, a)
    return p[i : i + n]


def pointer(p, b, i):
    return p[loc(b, 0x8300 + i)] + 256 * p[loc(b, 0x8350 + i)]


def pack_masks(p, q, b, count):
    def put(a, v):
        i = loc(b, a)
        q[i : i + len(v)] = v

    # 行8/9、10/11は左右ともそれぞれ同一。境界をまたぐ2行はまとめない。
    rows = [0, 1, 2, 3, 4, 4, 5, 5, *range(6, 20)]
    offsets = bytes(j * 4 for j in rows)

    def fold(data):
        result = b"".join(data[i * 4 : i * 4 + 4] for i in range(22) if i not in (5, 7))
        assert len(result) == 80
        assert b"".join(result[t : t + 4] for t in offsets) == data
        return result

    assert get(p, b, 0x83A4, 22) == bytes(range(0, 88, 4))
    put(0x83A4, offsets)
    put(0x8160, fold(get(p, b, 0x8160, 88)) + b"\xff" * 8)
    end = 0x8400 + 88 * count
    put(0x8400, b"\xff" * (end - 0x8400))
    groups = {}
    for i in range(count):
        a = pointer(p, b, i)
        assert a == 0x8400 + 88 * i
        # 元のページ越えが始まる行を、新しい表の同じ行に対応させる。
        cut = 256 - a % 256
        lo = 256 - offsets[cut // 4] if cut < 88 else 0
        key = (lo, fold(get(p, b, a, 88)))
        groups.setdefault(key, []).append(i)
    used = []

    def store(a, key, limit=end):
        data = key[1]
        assert 0x8400 <= a and a + len(data) <= limit
        assert all(a + len(data) <= x or a >= y for x, y in used)
        used.append((a, a + len(data)))
        put(a, data)
        for i in groups[key]:
            put(0x8300 + i, bytes([a % 256]))
            put(0x8350 + i, bytes([a // 256]))

    # 先にページ境界を割り当て、残る空間にページ内で完結する表を並べる。
    def gaps(ranges, limit=end):
        start = 0x8400
        for a, z in sorted(ranges):
            if start < a:
                yield start, a
            start = z
        if start < limit:
            yield start, limit

    cross = sorted(k for k in groups if k[0])
    for j, key in enumerate(cross):
        store(0x8400 + 256 * j + key[0], key)
    local = [k for k in groups if not k[0]]
    for a, z in list(gaps(used)):
        while local and a + 80 <= z:
            if a % 256 > 176:
                a += 256 - a % 256
                continue
            store(a, local.pop())
            a += 80
    assert not local
    # 左画面の絶対アドレス読みと右画面の間接読みを全行・全列で検証。
    for i in range(-1, count):
        x, y = (0x8160, 0x8160) if i < 0 else (pointer(p, b, i), pointer(q, b, i))
        for r in range(4, 26):
            for col in range(4):
                u = p[loc(b, 0x83A0 + r)] | col
                v = q[loc(b, 0x83A0 + r)] | col
                assert p[loc(b, x + u)] == q[loc(b, y + v)]
                assert (x % 256 + u >= 256) == (y % 256 + v >= 256)
    free = [(0x81B0, 0x81B8), *gaps(used)]
    for start, stop in free:
        assert get(q, b, start, stop - start) == b"\xff" * (stop - start)
    return {
        "phases": count,
        "blocks": len(groups),
        "saved": sum(z - a for a, z in free),
        "ranges_inclusive": [[f"{a:04X}", f"{z - 1:04X}", z - a] for a, z in free],
    }


def compact(p):
    assert sha256(p).hexdigest() in accepted.values()
    q = bytearray(p)
    report = {}
    for b, count in ((60, 79), (61, 78)):
        report[str(b)] = pack_masks(p, q, b, count)
    q, tx = release(bytes(q), report)
    assert len(q) == len(p) and q[524304:] == p[524304:]
    return q, {
        "mask_before_relocation": report,
        "transfer": tx,
        "net": sum(x["saved"] for x in report.values()) + tx["stale"],
    }


if __name__ == "__main__":
    for tag in accepted:
        f = Path(tag + ".nes")
        if tag == "pick" and not f.exists():
            continue
        q, report = compact(f.read_bytes())
        Path(tag + "pack.nes").write_bytes(q)
        Path("space.json").write_text(json.dumps(report, indent=2) + "\n", "utf8")
        print(tag, sha256(q).hexdigest(), report["net"])
