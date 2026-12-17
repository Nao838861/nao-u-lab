"""独立した6502単体試験。5軌道、157姿勢、OAM残量の組み合わせを確認。"""

from pathlib import Path

import numpy as np
from build39 import decode, fields, pos, poses
from py65.devices.mpu6502 import MPU

rom = Path("b39laser.nes").read_bytes()
ch = decode(rom)
f = fields(rom)
_, _, black, _ = poses(rom)
cpu = MPU()
m = cpu.memory
m[0x8000:0xA000] = rom[pos(42, 0) : pos(43, 0)]
m[0x37] = 1
trials = shown = 0
for phase in range(157):
    for path in range(5):
        for start in [0, 228, 248, 252]:
            age = (phase + path * 13 + start) % 122
            m[0x11] = (phase - 1) % 157
            m[0x63F4] = age
            m[0x6CD0] = path
            m[0x3C] = start
            m[512:768] = [0xFF] * 256
            cpu.pc = 0x8000
            cpu.sp = 255
            cpu.stPushWord(0x7FFE)
            for _ in range(3000):
                cpu.step()
                if cpu.pc == 0x7FFF:
                    break
            else:
                raise AssertionError((phase, path, age))
            trials += 1
            end = m[0x3C]
            assert start <= end <= 252 and end % 4 == 0
            assert m[512 : 512 + start] == [255] * start and m[512 + end : 768] == [
                255
            ] * (256 - end)
            grid = f[path, age]
            expected = (grid > 0) & ~black[phase]
            expected[:11] = False
            seen = set()
            for i in range(512 + start, 512 + end, 4):
                y, t, a, x = m[i : i + 4]
                if not a & 32:
                    continue
                assert a & 63 == 0x21 and x % 8 == 0 and (y + 1) % 8 == 0
                key = ((y + 1) // 8, x // 8)
                assert expected[key] and key not in seen
                seen.add(key)
                z = ch[12 + (t - 128) // 64, t % 64]
                if a & 64:
                    z = z[:, ::-1]
                if a & 128:
                    z = z[::-1]
                assert np.array_equal(z > 0, ch[125, grid[key] - 192] > 0)
            assert len(seen) == min(int(expected.sum()), (252 - start) // 4)
            shown += len(seen)
print(trials, shown)
