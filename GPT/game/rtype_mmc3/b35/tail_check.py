"""組み上がった6502コードで尻尾の全姿勢、全Y座標と判定の境界を照合する。"""

from pathlib import Path

from py65.devices.mpu6502 import MPU


def test(old, new):
    offset = 16 + 8192 * 58
    p = old[offset : offset + 8192]
    cpu = MPU()
    m = cpu.memory
    m[0x8000:0xA000] = new[offset : offset + 8192]
    count = 0
    for n in range(157):
        m[0x39] = n
        coords = p[38 * n : 38 * (n + 1)]
        for y in range(256):
            m[0x6146] = y
            intervals = []
            for x, h in zip(coords[::2], coords[1::2], strict=True):
                d = (y - 16 - h + 5) & 255
                if d < 10:
                    intervals.append((x - p[0x1AC5 + d], x + p[0x1ACF + d]))
            bounds = {0, 255, (y * 11 + n * 19) & 255}
            for lo, hi in intervals:
                bounds.update((lo - 1, lo, hi, hi + 1))
            cases = [(x, x) for x in bounds]
            cases.append((y // 2, min(255, y // 2 + 17)))
            for left, right in cases:
                m[0x70] = right
                m[0x6145] = left
                cpu.x = 0
                cpu.sp = 0xFD
                cpu.pc = 0x9F8B
                for _ in range(520):
                    if m[cpu.pc] == 0x60:
                        break
                    cpu.step()
                else:
                    raise AssertionError(cpu.pc)
                expected = any(left <= hi and right >= lo for lo, hi in intervals)
                assert bool(cpu.p & 1) == expected, (n, y, left, right)
                count += 1
    return count


if __name__ == "__main__":
    print(test(Path("b34laser.nes").read_bytes(), Path("b35laser.nes").read_bytes()))
