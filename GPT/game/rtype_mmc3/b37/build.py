"""B36から対空レーザーの8バンクを4バンクに再配置する。"""

from pathlib import Path
import hashlib, sys, json
from collections import Counter

src = Path(__file__).resolve().parent
sys.path[:0] = [str(src.parent / d) for d in ("b31", "b30-pack")]
from edge import asm
from transfer import tables, pos

base = {
    "laser": "10e37b6b88b636cca3d260c35d2330a8ce795e2ee56fdf4e7e12664d9ffcc422",
    "uniform": "5aa573ecd8fb6a93f3e600bec3fba6733d1e865d4b4f48a2631e2d7608d2cb2d",
}


def word(a):
    return a.to_bytes(2, "little")


def ptr(x, i):
    return int.from_bytes(x[i : i + 2], "little")


class Bank:
    def __init__(self, b):
        self.b = b
        self.buf = bytearray([255]) * 8192
        self.holes = [(0x8000, 0xA000)]
        self.used = Counter()

    def put(self, a, z, name):
        end = a + len(z)
        for i, (l, h) in enumerate(self.holes):
            if l <= a and end <= h:
                self.holes[i : i + 1] = [(x, y) for x, y in [(l, a), (end, h)] if x < y]
                self.buf[a - 32768 : end - 32768] = z
                self.used[name] += len(z)
                return
        raise ValueError((self.b, hex(a), len(z), name, self.holes))

    def alloc(self, z, name):
        _, a = min((h - l, l) for l, h in self.holes if h - l >= len(z))
        self.put(a, z, name)
        return a


def install(p, b):
    k = 42 + 2 * (b - 44)
    top = k < 46
    bank = Bank(b)
    i = pos(k, 0)
    old = p[i : i + 8192]
    # 共通の地形、描画、敵判定は既存番地を維持。後半は描画の差し替え先が1つ多い。
    for a, n in [
        (0, 27),
        (64, 83),
        (160, 41),
        (208, 41),
        (256, 912),
        (0x490, 57 if top else 32),
        (0x4D0, 486 if top else 470),
        (0x6C4, 150),
        (0x1216, 250),
        (0x1430, 118),
        (0x14AB, 512),
        (0x16B0, 0 if top else 60),
    ]:
        if not n:
            continue
        z = bytearray(old[a : a + n])
        twin = p[i + 8192 + a : i + 8192 + a + n]
        # 異なるのはclipとceilingへの分岐先だけ。
        for j in range(n):
            if z[j] != twin[j]:
                assert a + j in [0x6B4, 0x6B5, 0x12E7, 0x12E8, 0x130E, 0x130F]
        if a == 0x1216:
            for j, v in [
                (0x92ED, 7),
                (0x9300, 7),
                (0x92F1, 0x20),
                (0x92F6, 0x21),
                (0x9304, 0x30),
                (0x9309, 0x31),
            ]:
                z[j - 0x9216] = v
            z[0x92E7 - 0x9216 : 0x92E9 - 0x9216] = word(0x86A6 if top else 0x8900)
            z[-2:] = word(0x87A0 if top else 0x891B)
        if a == 0x4D0 and top:
            z[-2:] = word(0x8900)
        bank.put(a + 32768, z, "common")
    # 8姿勢の判定用タイルを同一ページに収め、先頭の候補番号を引いても桁借りを起こさない。
    for path, addr in [("b35/clip.s", 0x8900)] + (
        [("b36/ceiling.s", 0x87A0)] if top else []
    ):
        s = (
            (src.parent / path)
            .read_text("utf8")
            .replace("ORIGINAL", "$891b")
            .replace("ORIGIN", f"${addr:04x}")
        )
        s = (
            s.replace("and #3\n", "and #7\n")
            .replace("$8038", "$8030")
            .replace("$8039", "$8031")
            .replace("#$91", "#$88")
            .replace("$a8,$c0,$d8,$f0", "$40,$58,$70,$88,$a0,$b8,$d0,$e8")
        )
        z = asm("b37" + Path(path).stem, s, addr)
        assert len(z) == (172 if addr == 0x8900 else 117)
        bank.put(addr, z, "clip")
    cells = asm(
        "b37cell",
        f"LOWER={int(not top)}\n" + (src / "cell.s").read_text("utf8"),
        0x875A,
    )
    count = 2 if top else 3
    step = len(cells) // count
    assert step * count == len(cells)
    bank.put(0x875A, cells, "guard")
    programs = []
    for t in range(8):
        a = pos(k + t // 4, 0)
        buf = p[a : a + 8192]
        off = (t % 4) * 2
        j = ptr(buf, 48 + off) - 32768
        tiles = bytearray()
        slow = bytearray()
        while buf[j] != 96:
            dx, dy, tile = buf[j + 4], buf[j + 18], buf[j + 31]
            draw = ptr(buf, j + 33)
            assert buf[j : j + 35] == bytes.fromhex("a5d0 18 69") + bytes(
                [dx]
            ) + bytes.fromhex("c5d1 b01a c5d5 9016 aa a5d2 18 69") + bytes(
                [dy]
            ) + bytes.fromhex("ddab94 900b ddab95 b006 a8 a9") + bytes(
                [tile, 32]
            ) + word(draw)
            h = [0x8040, 0x9430, 0x96B0].index(draw)
            assert h < count
            slow.extend(
                bytes([0xA9, tile, 0xA2, dx, 0xA0, dy, 32]) + word(0x875A + step * h)
            )
            tiles.append(tile)
            j += 35
        n = len(tiles)
        assert 0 < n <= 24
        a = 0x11A8 + 24 * (t % 4)
        assert tiles == buf[a : a + n]
        bank.put(0x8840 + 24 * t, tiles, "tiles")
        start = ptr(buf, 56 + off) - 32768
        end = buf.index(bytes([105, n, 133, 200, 96]), start, start + 512) + 5
        programs.extend(
            [
                (0x8020 + 2 * t, slow + b"\x60", "slow"),
                (0x8030 + 2 * t, buf[start:end], "fast"),
            ]
        )
    bank.put(0x8020, bytes(32), "ptr")
    for dest, z, name in sorted(programs, key=lambda prog: -len(prog[1])):
        a = bank.alloc(z, name)
        bank.buf[dest - 32768 : dest - 32766] = word(a)
    return bank


def pack(p):
    q = bytearray(p)
    i = pos(3, 0x8410)
    assert p[i : i + 12] == bytes.fromhex("8a4a4a18692a207ed24c2d84")
    # 姿勢番号は0..31。8で割って下位2ビットが0の44とORすれば
    # B36のCLC+ADCと同じ時間で44..47になる（LSR+ORA）。
    assert max(p[pos(3, 0x938B) : pos(3, 0x940B)]) == 31
    q[i : i + 12] = bytes.fromhex("8a4a4a4a092c207ed24c2d84")
    banks = [install(p, b) for b in range(44, 48)]
    transfers = list(tables(p))
    moved = {}
    for refs, b, a, z in sorted(transfers, key=lambda e: -len(e[3])):
        if not 42 <= b < 50:
            continue
        if (b, a) not in moved:
            _, _, target = min(
                (h - l, x.b, x) for x in banks for l, h in x.holes if h - l >= len(z)
            )
            moved[b, a] = target.b, target.alloc(z, "other")
        nb, na = moved[b, a]
        for j, v in zip(refs, [nb, na & 255, na >> 8]):
            q[j] = v
    for bank in banks:
        q[pos(bank.b, 0) : pos(bank.b + 1, 0)] = bank.buf
        print(bank.b, bank.used, 8192 - sum(bank.used.values()))
    free = {42, 43, 48, 49}
    for b in free:
        q[pos(b, 0) : pos(b + 1, 0)] = b"\xff" * 8192
    assert len(q) == len(p) == 786448 and q[pos(64, 0) :] == p[pos(64, 0) :]
    assert [z for *_, z in tables(q)] == [z for *_, z in transfers]
    assert all(b not in free for _, b, _, _ in tables(q))
    stats = sum((x.used for x in banks), Counter())
    assert stats["other"] == 3080 and stats["tiles"] == 582
    return q, dict(stats)


if __name__ == "__main__":
    for tag, sha in base.items():
        p = Path(f"b36{tag}.nes").read_bytes()
        assert hashlib.sha256(p).hexdigest() == sha
        q, stats = pack(p)
        Path(f"b37{tag}.nes").write_bytes(q)
        print(tag, hashlib.sha256(q).hexdigest(), sum(stats.values()) - stats["other"])
        Path("space37.json").write_text(json.dumps(stats, indent=2))
