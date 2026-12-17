"""対空用PRGバンク内の割当を集計する。詳細はaa_size.md。"""

from pathlib import Path
import sys
from collections import Counter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "b30-pack"))
from transfer import tables


def measure(tag):
    p = Path(tag + ".nes").read_bytes()
    z = Counter()
    bg = set()
    cols = []
    for b in range(42, 50):
        bank = p[16 + b * 8192 : 16 + (b + 1) * 8192]
        used = bytearray(8192)

        def add(name, a, n):
            i = a & 8191
            assert 0 <= i <= 8192 - n and not any(used[i : i + n]), (name, b, hex(a))
            used[i : i + n] = bytes([1]) * n
            z[name] += n

        # B24以来の入口、判定用の表、砲台と地形の判定。旧コードの残りも含む。
        for a, n in [
            (0, 43),
            (48, 8),
            (64, 60),
            (160, 41),
            (208, 41),
            (256, 912),
            (0x4D0, 138),
            (0x6C4, 820),
            (0x1216, 105),
            (0x14AB, 512),
        ]:
            add("common", a, n)

        # 1バンク4姿勢。個別経路と一括経路の開始位置をROMの表から引く。
        def ptr(i):
            return int.from_bytes(bank[i : i + 2], "little") - 32768

        for k in range(4):
            pc = ptr(48 + k * 2)
            start = pc
            while bank[pc] != 96:
                assert (
                    bank[pc : pc + 3] == bytes.fromhex("a5d018") and bank[pc + 32] == 32
                )
                dest = ptr(pc + 33)
                bg.add(bank[pc + 31] if dest == 64 else bank[dest + 27])
                pc += 35
            n = (pc - start) // 35
            cols.append(n)
            add("slow", start, pc - start + 1)
            if tag != "b24":
                start = ptr(56 + k * 2)
                end = bank.index(bytes([105, n, 133, 200, 96]), start, start + 512) + 5
                add("fast", start, end - start)
        if tag != "b24":
            for a, n in [(56, 8), (0x490, 32), (0x55A, 332), (0x127F, 147)]:
                add("gate", a, n)
        if tag.startswith(("b34", "b35", "b36")):
            for a in [0x1430, 0x16B0]:
                if bank[a] == 133:
                    add("draw", a, 60)
        if tag.startswith(("b35", "b36")):
            for a, n in [
                (0x7C, 23),
                (0x11A8, 96),
                (0x146C, 58),
                (
                    [0x8D41, 0x9EC6, 0x909A, 0x9F50, 0x9F16, 0x9EBE, 0x9F40, 0x9F14][
                        b - 42
                    ],
                    168,
                ),
            ]:
                add("clip", a, n)
        if tag.startswith("b36") and b < 46:
            for a, n in [(0x4B0, 25), (0x6A6, 16), (ptr(0x130E), 113)]:
                add("top", a, n)
        if tag.startswith(("b34", "b35", "b36")):
            for a, code in set((a, code) for _, q, a, code in tables(p) if q == b):
                add("other", a, len(code))

    assert len(bg) == 39 and sum(cols) == 582
    total = sum(z.values()) - z["other"]
    print(tag, dict(z), total, "PRG bytes,", len(bg) * 16, "CHR bytes")
    return total


def trial():
    from hashlib import sha256

    p = bytearray(Path("b36laser.nes").read_bytes())
    assert (
        sha256(p).hexdigest()
        == "10e37b6b88b636cca3d260c35d2330a8ce795e2ee56fdf4e7e12664d9ffcc422"
    )
    for b in range(42, 50):
        i = 16 + b * 8192 + 0x75A
        assert p[i - 2 : i] == bytes([24, 96])
        p[i : i + 670] = bytes([255]) * 670
    Path("aa5360.nes").write_bytes(p)


def verify():
    for route in ("best", "base"):
        for f in (
            "frames.bin",
            "beams.bin",
            "oam.bin",
            "log.csv",
            "palette.bin",
            "ppu.csv",
        ):
            original = (
                "final36" if route == "base" and "--repeat" in sys.argv else "b36laser"
            )
            a, b = (Path(route + tag, f).read_bytes() for tag in (original, "aa5360"))
            assert a and a == b, (route, f)
        print(route, "一致")


if __name__ == "__main__":
    if "--check" in sys.argv:
        verify()
    else:
        for tag in ("b24", "b34laser", "b35laser", "b36laser", "b36uniform"):
            measure(tag)
        if "--trial" in sys.argv:
            trial()
