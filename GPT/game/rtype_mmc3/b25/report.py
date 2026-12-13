"""同じパッドの読み込み番号で、最初のクリアまで全更新を照合。"""

import csv, json, hashlib
from pathlib import Path
import numpy as np

from sprites import audit_sprites


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def collect(mode, count):
    tags = ("ref", "b24", "b25")
    a, b, c = [
        np.loadtxt(mode + t + "/log.csv", int, delimiter=",")[:count] for t in tags
    ]
    pad = np.fromfile("final0.pad" if mode == "base" else "max.pad", "u1")[:count]
    for x in a, b, c:
        assert len(x) == count and np.array_equal(x[:, 0], np.arange(1, count + 1))
        assert np.array_equal(a[:, 3:18], x[:, 3:18])
        assert np.array_equal(pad, x[:, 3])
        assert not np.any(x[:, [7, 14, 16]]) and not x[:-1, 13].any()
        assert x[-1, 13] == 1 and x[-1, 12] == 0
    assert np.array_equal(b[:, 24:], c[:, 24:])
    out = {}
    for tag, x in zip(tags, (a, b, c)):
        ix = [1, 1636, 2124, 3047, 3707, 4377, count]
        note = {
            "publish_frames_1based": {str(j): int(x[j - 1, 1]) + 1 for j in ix},
            "extra_fields_after_first": int(x[-1, 1] - x[0, 1] + 1 - count),
        }
        if tag != "ref":
            pp = np.loadtxt(mode + tag + "/ppu.csv", int, delimiter=",")
            note["mask_outside_vblank"] = pp[
                (pp[:, 0] <= count) & (pp[:, 2] < 241)
            ].tolist()
        out[tag] = note
    out["hp_changes"] = [
        [i + 1, int(row[12])]
        for i, row in enumerate(a)
        if i and row[12] != a[i - 1, 12]
    ]
    out["items_update_force_bit_missile_laser_speed"] = [
        [i + 1, *row[[8, 9, 10, 11, 17]].tolist()]
        for i, row in enumerate(a)
        if i and row[15] > a[i - 1, 15]
    ]
    out["aa_active_flag_disagreement_updates"] = (
        np.flatnonzero((a[:, 24:26] > 0).any(axis=1) != (c[:, 24:26] > 0).any(axis=1))
        + 1
    ).tolist()
    out["reflection_active_flag_disagreement_updates"] = (
        np.flatnonzero((a[:, 26] > 0) != (c[:, 26] > 0)) + 1
    ).tolist()
    if mode == "best":
        assert list(c[-1, [8, 9, 10, 11, 15, 17]]) == [3, 1, 1, 2, 6, 1]
        out["aa_updates_at_max"] = int(
            np.count_nonzero((c[2123:3046, 24:26] > 0).any(axis=1))
        )
        out["reflection_updates_at_max"] = int(np.count_nonzero(c[3046:5476, 26]))
    with open(mode + ".csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            "update,ref_frame,b24_frame,b25_frame,pad,x,y,cam,dying,force,bit,missile,weapon,hp,clear,invincible,items,deaths,speed,aa0,aa1,reflection".split(
                ","
            )
        )
        for i, row in enumerate(c):
            w.writerow(
                [i + 1, *[int(x[i, 1]) + 1 for x in (a, b, c)], *row[3:18], *row[24:]]
            )
    return out


def results():
    out = {
        "sha256": {
            n: sha(n)
            for n in ["ref.nes", "b24.nes", "b25.nes", "max.pad", "final0.pad"]
        }
    }
    for m, n in [("base", 5786), ("best", 5477)]:
        out[m] = collect(m, n)
    out["sprites_total_xyattr_chr_palette_scanlines"] = audit_sprites()
    Path("results.json").write_text(json.dumps(out, indent=2) + "\n", "utf8")
    print("OK", out["base"]["b25"], out["best"]["b25"])


if __name__ == "__main__":
    results()
