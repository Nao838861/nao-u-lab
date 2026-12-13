import hashlib
import subprocess
from pathlib import Path

import numpy as np

p = bytearray(Path("b25.nes").read_bytes())
assert (
    hashlib.sha256(p).hexdigest()
    == "4f90f51c4e783fa567ed621d230783e74f610c90502f18d5c4f8c1d060f8e59c"
)
ref = Path("ref.nes").read_bytes()
assert (
    hashlib.sha256(ref).hexdigest()
    == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
)


def at(b, a):
    return 16 + 8192 * b + (a & 8191)


def put(b, a, data):
    if isinstance(data, str):
        data = bytes.fromhex(data)
    assert (a & 8191) + len(data) <= 8192
    i = at(b, a)
    p[i : i + len(data)] = data


def asm(name, start, size):
    Path(name + ".cfg").write_text(
        f"MEMORY {{ ROM: start=${start:04x}, size=${size:04x}, file=%O; }}\nSEGMENTS {{ CODE: load=ROM,type=ro; }}\n"
    )
    subprocess.run(["ca65", name + ".s", "-o", name + ".o"], check=True)
    subprocess.run(
        ["ld65", "-C", name + ".cfg", name + ".o", "-o", name + ".bin"], check=True
    )
    return Path(name + ".bin").read_bytes()


def word(a):
    return int(a).to_bytes(2, "little")


chr3 = np.frombuffer(p, dtype="u1", offset=16 + 524288).reshape(256, 64, 16)


def pat(k, i):
    b = np.unpackbits(chr3[k, i % 64]).reshape(2, 8, 8)
    return b[0] + 2 * b[1]


def column(x):
    i = at(50 + x // 32, 32 + 2 * (x % 32))
    return at(50 + x // 32, int.from_bytes(p[i : i + 2], "little"))


def lane():
    put(40, 0x9E00, asm("road", 0x9E00, 512))
    rows = [
        (0x7300 + (y - 4) * 112 if y < 13 else 0x7700 + (y - 13) * 112) - 62
        for y in range(32)
    ]
    rows[:4] = [0, 0, 0, 0x7E80 - 62]
    rows[26:] = [0] * 6
    put(40, 0x80A0, bytes(t & 255 for t in rows))
    put(40, 0x80C0, bytes(t >> 8 for t in rows))
    slots = iter([*range(41, 59), 62, 63])
    glyphs = {}
    for y in (12, 16):
        for x in range(106, 120, 2):
            off = column(x & ~3) + 169 + 13 * (y // 4) + 9
            shift = (x & 2) + 2 * (y & 2)
            pal = p[off] >> shift & 3
            if pal % 2 == 0:
                continue
            cells = []
            for j in range(y, y + 2):
                for i in range(x, x + 2):
                    a = column(i) + 11 + j * 5
                    assert p[a - 1] == 169 and p[at(40, 256 * j + i)] == 255
                    t = p[a]
                    row = j // 3 * 3 + t // 64
                    cells.append((a, i, j, pat(p[at(1, 0xA8CB + row)], t)))
            # Keep dark cutouts black, or keep the brighter ridge cream.
            lights = sum(int((q > 1).sum()) for a, i, j, q in cells)
            new = 2 if lights >= 6 or pal == 3 else 0
            p[off] = (p[off] & ~(3 << shift)) | (new << shift)
            for a, i, j, q in cells:
                b = (q >= 2) if new else (q == 1)
                if not new and q.max() <= 1:
                    t = p[a]
                elif not b.any():
                    t = 192
                else:
                    tile = np.packbits(b).tobytes() + bytes(8)
                    if tile not in glyphs:
                        slot = next(slots)
                        assert not chr3[255, slot].any()
                        chr3[255, slot] = np.frombuffer(tile, "u1")
                        glyphs[tile] = 192 + slot
                    t = glyphs[tile]
                p[a] = p[at(40, 256 * j + i)] = t
    print("edge tiles", len(glyphs))


lane()
# PRG736の音符列を起動時の4番・ボス2番・クリア3番の順で展開。
from collections import Counter
from itertools import groupby

bank = ref[at(61, 0) : at(61, 0) + 8192]


def sequence(song, ch, repeat):
    t = 0x54C + 6 * (song - 1) + ch + (48 if repeat else 0)
    u = (bank[t] + 256 * bank[t + 24]) & 8191
    notes = []
    while bank[u]:
        d = bank[u]
        u += 1
        if d >= 128:
            d -= 128
            v = bank[u]
            u += 1
        else:
            v = bank[0x62C + d]
            d = bank[0x5AC + d]
        notes += [v] * d
    return notes


def pulse(ch, n):
    if not n:
        return None
    key = n & 127
    if key >= 103:
        return (key - 16, 0xB1 if n >= 128 else 0xB4)
    return key, bank[0x52E + ch * 2 + (9 if n >= 128 else 0)]


def arrange(song, repeat):
    lines = [sequence(song, ch, repeat) for ch in range(6)]
    assert len(set(map(len, lines))) == 1
    lead = []
    other = []
    for i, values in enumerate(zip(*lines)):
        q = [pulse(ch, values[ch]) for ch in (0, 1, 3, 4)]
        # ボスの高音の装飾に入ったら2番のリフを保護する
        if song == 2 and (repeat or i >= 289):
            q[0], q[1] = q[1], q[0]
        a, b, c, d = q
        if not a and c:
            a, c = c, None
        if not b:
            b = c or d
        lead.append(a)
        other.append(b)
    return [lines[2], other, lead, lines[5]]


def runs(line):
    for v, g in groupby(line):
        n = sum(1 for _ in g)
        while n > 0:
            yield min(n, 127), v
            n -= 127


def compile_score():
    assert p[at(2, 0x98B0) : at(2, 0x8000) + 8192] == b"\xff" * 1872
    ids = {None: 0}
    streams = []
    freq = Counter()
    for song, pre, loop in [(4, 2217, 2218), (2, 1059, 770), (3, 632, 127)]:
        start = arrange(song, False)
        repeat = arrange(song, True)
        assert len(start[0]) == pre and len(repeat[0]) == loop
        for k, (first, cycle) in enumerate(zip(start, repeat)):
            assert first[-loop:] == cycle or song == 4
            if song == 4:
                assert first == cycle[1:]
            rest = None if k in (1, 2) else 0
            parts = (
                [[rest] * 221 + first[:-loop], cycle]
                if song == 3
                else [first[:-loop], cycle]
                if song == 2
                else [cycle[0:1], cycle[1:]]
            )
            chunks = []
            for data in parts:
                notes = []
                for dur, v in runs(data):
                    if k in (1, 2):
                        v = ids.setdefault(v, len(ids))
                    notes.append((dur, v))
                freq.update(notes)
                chunks.append(notes)
            streams.append((song, k, chunks))
    assert len(ids) <= 256
    print("pulse timbres", len(ids))
    for (pitch, vol), idx in list(ids.items())[1:]:
        assert 21 <= pitch <= 102
        for base, v in [
            (0x9900, vol),
            (0x9A00, bank[0x19C7 + pitch - 21]),
            (0x9B00, bank[0x1975 + pitch - 21]),
        ]:
            p[at(2, base + idx)] = v
    codes = {pair: j + 1 for j, (pair, _) in enumerate(freq.most_common(127))}
    for (d, v), j in codes.items():
        p[at(2, 0x81D9 + j)] = d
        p[at(2, 0x8259 + j)] = v
    ptr = 0x82D9
    for song, k, chunks in streams:
        offsets = []
        for chunk in chunks:
            offsets.append(ptr)
            for pair in chunk:
                d, v = pair
                code = bytes([codes[pair]]) if pair in codes else bytes([128 + d, v])
                put(2, ptr, code)
                ptr += len(code)
        p[at(2, ptr)] = 0
        ptr += 1
        if song == 4:
            offsets.reverse()
        for j, addr in enumerate(offsets):
            for slot in [k + 2, k - 1] if k in (1, 2) else [k + 2]:
                o = 0x8191 + 6 * {4: 0, 2: 1, 3: 2}[song] + slot + 36 * j
                p[at(2, o)] = addr & 255
                p[at(2, o + 18)] = addr >> 8
    print("score end", hex(ptr))
    assert ptr <= 0x1599 + 32768
    put(2, 0x9C00, asm("sound", 0x9C00, 1024))
    put(2, 0x8000, "4c009c")
    put(2, 0x8126, "4c309c")
    # 通常ショットは立ち上がりと下降を残して伴奏の復帰を早める。
    put(2, 0x9791, "03")
    put(2, 0x97BA, "7368 7346 7235")


compile_score()


def fast_poses():
    # 中央の障害物がない7×6タイルに限定。全体が収まるときだけ、全点を一括生成。
    gate = asm("gate", 0x927F, 0x94AB - 0x927F)
    for b in range(42, 50):
        start = at(b, 0)
        data = p[start : start + 8192]

        def unused(a, s, data=data, b=b):
            assert data[a % 8192 : a % 8192 + len(s)] == b"\xff" * len(s)
            put(b, a, s)

        unused(0x927F, gate)
        unused(0x8490, bytes((i + 1) % 32 for i in range(32)))

        def limits(i, data=data):
            # 砲台のありうる列では、元の点単位判定を残す。
            upper = any(p[at(1, 0xADC6 + i) : at(1, 0xADC6 + i) + 7])
            lower = any(p[at(1, 0xAE8E + i) : at(1, 0xAE8E + i) + 7])
            lo = max(10 if upper else 3, max(data[0x14AB + i : 0x14AB + i + 7]))
            hi = min(20 if lower else 26, min(data[0x15AB + i : 0x15AB + i + 7]))
            return lo, max(0, hi - 5)

        unused(0x855A, bytes(limits(i)[0] for i in range(166)))
        unused(0x8600, bytes(limits(i)[1] for i in range(166)))
        put(b, 0x8018, "4c7f92")
        programs = []
        for k, u in enumerate((0x8A00, 0x8E00, 0x9700, 0x9B00)):
            h = u % 8192
            v = h
            cells = []
            while data[v] != 96:
                assert data[v : v + 3] == bytes.fromhex("a5d018") and data[
                    v + 32 : v + 35
                ] == bytes.fromhex("204080")
                cells.append((data[v + 4], data[v + 18], data[v + 31]))
                v += 35
            assert max(x for x, y, t in cells) <= 6 and max(y for x, y, t in cells) <= 5
            programs.append((0x8030 + 2 * k, data[h : v + 1]))
            code = bytearray()
            for axis, zp, dest in [
                (0, 0xD3, 0x6206),
                (1, 0xD2, 0x6266),
                (2, None, 0x62C6),
            ]:
                prev = None
                for i in sorted(range(len(cells)), key=lambda i: cells[i][axis]):
                    val = cells[i][axis]
                    if val != prev:
                        if zp is None:
                            code.extend([0xA9, val])
                        elif prev is None:
                            code.extend([0xA5, zp, 0x18, 0x69, val])
                        else:
                            code.extend([0x69, val - prev])  # guaranteed no carry
                        prev = val
                    code += b"\x9d" + word(dest + i)
            code += bytes([0x8A, 0x18, 0x69, len(cells), 0x85, 0xC8, 0x60])
            programs.append((0x8038 + 2 * k, code))
        holes = [[0x8A00, 0x9216], [0x9700, 0xA000], [0x927F + len(gate), 0x94AB]]
        for a, s in sorted(programs, key=lambda pair: -len(pair[1])):
            h = max(holes, key=lambda r: r[1] - r[0])
            assert h[0] + len(s) <= h[1], (b, len(s), holes)
            put(b, a, word(h[0]))
            put(b, h[0], s)
            h[0] += len(s)


fast_poses()

put(3, 0x8458, asm("reflect", 0x8458, 120))
Path("b26.nes").write_bytes(p)
