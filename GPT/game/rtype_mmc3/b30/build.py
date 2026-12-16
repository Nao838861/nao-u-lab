"""B29を元にPRG736の発射物・ロボット、道中とボスの背景を修正する。"""

import hashlib
import shutil
import subprocess
from pathlib import Path

import numpy as np
from py65.devices.mpu6502 import MPU
from py65.disassembler import Disassembler

root = Path(__file__).resolve().parent
p = bytearray(Path("b29.nes").read_bytes())
ref = Path("ref.nes").read_bytes()
assert (
    hashlib.sha256(p).hexdigest()
    == "a58f5b286a3d3b14105fd5d87f2a675aa82310f2882987e1aab9c01bb5ec7842"
)
assert (
    hashlib.sha256(ref).hexdigest()
    == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
)
# 既存の壁の敵と同じ番号を使わない。反射レーザーの直前の5枚を使う。
src = 16 + 736 * 1024 + 762 * 1024 + (0xF9 - 0x80) * 16
for page in (2, 6):
    dst = 16 + 512 * 1024 + page * 1024 + 0x4B * 16
    p[dst : dst + 80] = ref[src : src + 80]
table = 16 + 25 * 8192 + 0xE3D
Path("angles.bin").write_bytes(ref[table : table + 21])


def at(b, a):
    return 16 + 8192 * b + (a & 8191)


def put(b, a, v, fill=None):
    if isinstance(v, str):
        v = bytes.fromhex(v)
    i = at(b, a)
    if fill is not None:
        assert p[i : i + len(v)] == bytes([fill]) * len(v)
    assert (a & 8191) + len(v) <= 8192
    p[i : i + len(v)] = v


def assemble(name):
    shutil.copyfile(root / (name + ".s"), name + ".s")
    subprocess.run(["ca65", name + ".s", "-o", name + ".o"], check=True)
    subprocess.run(["ld65", "-t", "none", name + ".o", "-o", name + ".bin"], check=True)
    return Path(name + ".bin").read_bytes()


# MMC5のロボット弾本体と噴射炎。分岐距離は維持し、アドレスだけ移す。
Path("robot.bin").write_bytes(b"")
base = 0x9900 + len(assemble("shots"))
data = bytearray(ref[at(25, 0xB131) : at(25, 0xB20C)])
dis = Disassembler(MPU(memory=list(data) + [0] * 65536))
i = 0
while i < 0x1FE - 0x131:
    n, cmd = dis.instruction_at(i)
    if n == 3:
        a = int.from_bytes(data[i + 1 : i + 3], "little")
        if 0xB131 <= a < 0xB20C:
            a += base - 0xB131
        elif 0x6ACD <= a <= 0x6ACF:
            a += 0x6119 - 0x6ACD
        else:
            assert 0x200 <= a <= 0x207
        data[i + 1 : i + 3] = a.to_bytes(2, "little")
    if n == 2 and "#" not in cmd and not cmd.startswith("B"):
        data[i + 1] = {0xA5: 0xD0, 0xA8: 0xD1, 0xAA: 0xD2}[data[i + 1]]
    i += n
assert i == 0xCD
Path("robot.bin").write_bytes(data)
put(52, 0x9900, assemble("shots"), 255)
# 特殊な弾がない場合は従来の展開済みルーチンへ直行。
gate = assemble("switch")
put(1, 0xBFC5, gate[:3], 0xEA)
put(1, 0xBFD8, gate[19:], 0xEA)
put(1, 0xBF3D, "a934 8501 8d0180 200099 a900 8501 8d0180 60", 0xEA)
put(62, 0xCE21, "20d8bf")
# ロボット4ポーズ。形状データは同一、頭と胸の色指定2バイトだけが異なる。
for a, b, n in [
    (0xD919, 0xBBFA, 65),
    (0xD95A, 0xBC3B, 73),
    (0xD9A3, 0xBC84, 65),
    (0xD9E4, 0xBCC5, 61),
]:
    v = ref[at(26, b) : at(26, b) + n]
    assert [j for j in range(n) if p[at(62, a + j)] != v[j]] == [2, 18]
    put(62, a, v)


# 余裕のある場合だけ座標・色ごとにまとめて書く。はみ出す場合は順番に処理。
def compile_poses():
    sizes = []
    fast = []
    tables = []
    for i, a in enumerate((0xD919, 0xD95A, 0xD9A3, 0xD9E4)):
        pos = at(62, a)
        n = [16, 18, 16, 15][i]
        pose = p[pos : pos + n * 4]
        assert p[pos + n * 4] == 128
        sizes.append(n * 4)
        tables.append(f"data{i}: .byte " + ",".join(map(str, [*pose, 128])))
        fast.append(f"pose{i}:")

        def group(k, pose=pose):
            for v in sorted(set(pose[k::4])):
                if k in (0, 3):
                    fast.append(f"lda ${129 if k == 0 else 128:02x}")
                    if v:
                        fast.extend(["clc", f"adc #{v}"])
                else:
                    fast.append(f"lda #{v}")
                fast.extend(
                    f"sta ${512 + j:04x},x"
                    for j in range(k, len(pose), 4)
                    if pose[j] == v
                )

        group(0)
        group(3)
        group(1)
        fast.extend(["lda $7f", f"beq plain{i}", "lda #2"])
        fast.extend(f"sta ${512 + j:04x},x" for j in range(2, len(pose), 4))
        fast.extend([f"jmp end{i}", f"plain{i}:"])
        group(2)
        fast.extend([f"end{i}:", "txa", "clc", f"adc #{n * 4}", "tax", "rts"])
    labels = ["sizes: .byte " + ",".join(map(str, sizes))]
    for name, op in [("lo", "<"), ("hi", ">")]:
        labels.append(
            name + ": .byte " + ",".join(f"{op}(pose{i}-1)" for i in range(4))
        )
        labels.append(
            "data" + name + ": .byte " + ",".join(f"{op}data{i}" for i in range(4))
        )
    Path("poses.inc").write_text("\n".join(labels + fast + tables) + "\n")


compile_poses()
mech = assemble("mech")
print("mech", len(mech))
put(53, 0x9808, mech, 255)
put(63, 0xE0F6, "4c19d9")
put(
    62,
    0xD919,
    "a500 48 a986 8500 8d0080 a501 48 a935 8501 8d0180 200898 68 8501 8d0180 68 8500 8d0080 e48a b003 4c39e1 4c49e1",
)
fade = assemble("fade")
assert len(fade) <= 65
put(63, 0xFDF2, fade)
put(52, 0x9808, assemble("inks"), 255)

# ボスの尻尾の通る16×16属性をパレット1から3に移す。
# どちらも青の位置は同じ。泡の縁を尾の赤に合わせる。
for x, y in [
    (12, 14),
    (18, 14),
    (12, 16),
    (14, 16),
    (16, 16),
    (18, 16),
]:
    i = at(4, 0x82A8 + 960 + y // 4 * 8 + x // 4)
    s = (x & 2) + 2 * (y & 2)
    assert (p[i] >> s) & 3 == 1
    p[i] |= 2 << s


def tail_attributes():
    # B29の157位相で、背景と共有する区画に尻尾の明色が入る期間。
    # 開始位相を含み、終了位相を含まない。14,22は周期の先頭をまたぐ。
    spans = [
        (20, 12, 72, 134),
        (22, 12, 86, 130),
        (14, 22, 133, 22),
        (16, 24, 135, 151),
        (18, 24, 129, 148),
    ]
    table = at(4, 0x82A8 + 960)

    def attributes(phase):
        out = bytearray(p[table : table + 64])
        for x, y, lo, hi in spans:
            index = y // 4 * 8 + x // 4
            shift = (x & 2) + 2 * (y & 2)
            assert (out[index] >> shift) & 3 == 1
            if (phase - lo) % 157 < (hi - lo) % 157:
                out[index] |= 2 << shift
        return out

    frames = [attributes(i) for i in range(157)]
    p[table : table + 64] = frames[1]
    slots = {54: 0x9808, 55: 0x9808}
    for phase, current in enumerate(frames):
        edits = [j for j, v in enumerate(current) if v != frames[phase - 1][j]]
        if not edits:
            continue
        assert len(edits) == 1
        j = edits[0]
        # 変化する位相だけ、もとの転送の前に18 CPUサイクルの書き込みを追加。
        code = bytearray(
            [
                0xA9,
                0x23,
                0x8D,
                6,
                32,
                0xA9,
                0xC0 + j,
                0x8D,
                6,
                32,
                0xA9,
                current[j],
                0x8D,
                7,
                32,
            ]
        )
        indices = [at(4, 157 * k + phase) for k in (1, 2, 3)]
        src = at(p[indices[0]], p[indices[1]] + 256 * p[indices[2]])
        end = src
        while p[end] != 0x60:
            assert p[end] in (0xA9, 0xA2, 0xA0, 0x8D, 0x8E, 0x8C)
            end += 2 if p[end] >= 0xA0 else 3
        code.extend(p[src : end + 1])
        bank = min(slots, key=slots.get)
        pos = slots[bank]
        assert pos + len(code) <= 0xA000
        put(bank, pos, code, 255)
        slots[bank] += len(code)
        for index, value in zip(indices, (bank, pos & 255, pos >> 8)):
            p[index] = value


tail_attributes()

chr3 = np.frombuffer(p, "u1", offset=524304).reshape(256, 64, 16)
pages = p[at(1, 0xA8CB) : at(1, 0xA8CB) + 30]


def cell(x, y):
    return 16 + p[16 + 0x248 + x] + 256 * (p[16 + 0x310 + x] - 128) + y


def attr(x, y):
    return p[16 + 0x1BAC + x // 4 * 8 + y // 4] >> ((x & 2) + 2 * (y & 2)) & 3


def replace(x, y, t):
    a = cell(x, y)
    b = at(50 + x // 32, 0)
    ptr = (
        b
        + int.from_bytes(p[b + 32 + x % 32 * 2 : b + 34 + x % 32 * 2], "little")
        - 0x8000
    )
    i = ptr + 11 + y * 5
    assert p[i] == p[a] and p[i + 1 : i + 4] == b"\x8d\x07\x20"
    r = at(40, y * 256 + x)
    if p[r] != 255:
        assert p[r] == p[a]
        p[r] = t
    p[a] = p[i] = t


# 上下の砲台の下絵だけを除去。壁の輪郭と周囲の配線は残す。
for x in [97, 98, 100, 101]:
    for y in [7, 8, 21, 22]:
        t = p[cell(x, y)]
        if (x, y) == (101, 8) or (x, y) == (101, 21):
            continue
        v = chr3[pages[y], t % 64].reshape(2, 8)
        assert (
            sum(
                p[cell(a, b)] < 192 and p[cell(a, b)] % 64 == t % 64
                for b in range(30)
                if pages[b] == pages[y]
                for a in range(200)
            )
            == 1
        )
        if y == 7:
            v[:, 3:] = 0
        elif y == 22:
            v[:, :6] = 0
        else:
            v[0] &= ~v[1]
            v[1] = 0

# 繰り返し配置された天井砲台。上の足場と配線を除いた砲身だけを落とす。
for y, columns in [
    (4, [38, 39, 41, 42, 76, 81, 82, 89, 90, 124, 125]),
    (5, [70, 71, 73, 74]),
    (6, [70, 71, 73, 74]),
]:
    for x in columns:
        v = chr3[pages[y], p[cell(x, y)] % 64].reshape(2, 8)
        start = 5 if y == 5 else 0
        v[0, start:] &= ~v[1, start:]
        v[1, start:] = 0
replace(127, 4, 0x50)

# 最終区間の背景ドットは地形の黒い線に統合。レーザー用の色は維持。
free = {
    page: [
        k
        for k in range(64)
        if k
        not in {
            p[cell(x, y)] % 64
            for x in range(200)
            for y in range(2, 28)
            if pages[y] == page
        }
    ]
    for page in set(pages[2:28])
}
remap = {}
for x in range(134, 174):
    for y in range(2, 25):
        t = p[cell(x, y)]
        page = pages[y]
        v = chr3[page, t % 64]
        if attr(x, y) or not v[8:].any():
            continue
        key = page, t % 64
        if key not in remap:
            k = free[page].pop()
            remap[key] = k
            chr3[page, k, :8] = v[:8] | v[8:]
            chr3[page, k, 8:] = 0
        replace(x, y, (t & 192) + remap[key])
for t in [0x54, 0x73]:
    assert all(attr(x, 25) == 0 for x in range(200) if p[cell(x, 25)] == t)
    v = chr3[pages[25], t % 64]
    v[:8] |= v[8:]
    v[8:] = 0
Path("b30.nes").write_bytes(p)
print(hashlib.sha256(p).hexdigest())
