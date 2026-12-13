"""未改変のPRG736でパッド入力と表示フレームの対応を検証する。"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
ROM = ROOT.parent / "baseline/R-Type-MMC5-PRG736-13p75Mbit.nes"
SHA = "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
SAMPLES = [110, 306, 1350, 1611, 1654, 2151, 2260, 2600, 3090, 3240, 3320,
           3757, 3905, 4000, *range(4052, 4068), 4101, 4250, 4300, 4360, 4385,
           4400, 4429, 4480, 4565, 4720, 5100, 5528, 5541, 5900]


def check(ok, what):
    if not ok:
        raise ValueError(what)


def replay(mesen, rom, dest):
    check(hashlib.sha256(rom.read_bytes()).hexdigest() == SHA, "PRG736のSHA-256不一致")
    tape = bytes.fromhex((ROOT / "route.hex").read_text(encoding="ascii"))
    check(len(tape) == 5477 and all(v & 0x70 == 0 for v in tape), "入力長またはボタン異常")
    samples = ",".join(f"[{i}]=true" for i in SAMPLES)
    dest.mkdir(parents=True, exist_ok=False)
    lua = dest / "active.lua"
    lua.write_text(f'local tape="{tape.hex()}"\nlocal out="{dest.as_posix()}"\nlocal samples={{{samples}}}\n'
                   + (ROOT / "replay.lua").read_text(encoding="utf8"), encoding="utf8")
    # ユーザーの設定、チート、ステート、既存の計測ログから隔離する。
    with TemporaryDirectory(dir=dest) as tmp:
        runtime = Path(tmp)
        for src in [mesen, *mesen.parent.glob("*.dll")]:
            shutil.copy2(src, runtime / src.name)
        config = {"Debug": {"ScriptWindow": {"AllowIoOsAccess": True}},
                  "Nes": {"Port1": {"Type": "NesController"}}}
        (runtime / "settings.json").write_text(json.dumps(config), encoding="utf8")
        with (dest / "mesen.log").open("wb") as log:
            subprocess.run([runtime / mesen.name, "--testrunner", "--timeout=90",
                            "--donotsavesettings", "--enableStdout", rom, lua],
                           cwd=dest, stdout=log, stderr=subprocess.STDOUT, timeout=110,
                           check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    check(all((dest / f"{i}.png").stat().st_size for i in SAMPLES), "画像欠落")


def analyze(path):
    with path.open(encoding="ascii", newline="") as f:
        rows = [{k: int(v) for k, v in row.items()} for row in csv.DictReader(f)]
    check([r["frame"] for r in rows] == list(range(1, 6101)), "フレーム欠落")
    check(not any(r[k] for r in rows for k in ("mismatch", "inv", "dying", "deaths")),
          "入力不一致、無敵、死亡のいずれかを検出")
    check(rows[-1]["clear"] == 1 and rows[-1]["reads"] == 5477, "未撃破または入力長不一致")
    play = rows[9:next(i for i, r in enumerate(rows) if r["clear"]) + 1]
    check(play[0]["tick"] == play[0]["reads"] == 1, "開始位置が異なる")
    stalls, drops, pickups, damage = [], [], [], []
    updates = 1
    for a, b in zip(play, play[1:]):
        step = (b["tick"] - a["tick"]) % 256
        check(step <= 1, "tickが不連続")
        updates += step
        if not step:
            stalls.append(b["frame"])
        for slot in ("item0", "item1", "item2"):
            if b[slot] and not a[slot]:
                drops.append([b["frame"], b[slot]])
        if b["pickups"] != a["pickups"]:
            check(b["pickups"] == a["pickups"] + 1, "取得順の異常")
            pickups.append([b["frame"], updates, b["weapon"], b["force"]])
        if b["hp"] != a["hp"]:
            damage.append([b["frame"], updates, b["hp"]])
    check([d[1] for d in drops] == [4, 2, 3, 1, 5, 2] and len(pickups) == 6
          and all(d[0] < p[0] for d, p in zip(drops, pickups)), "ドロップ・取得異常")
    check([h[2] for h in damage] == list(range(23, -1, -1)), "ボスHP変化が異なる")
    full = [r for r in play if r["force"] == 3 and r["bit"] and r["missile"] and r["speed"]]
    check(any(r["weapon"] == 1 and r["aa0"] and r["aa1"] for r in full), "対空未確認")
    check(any(r["weapon"] == 2 and r["ray"] and r["boss"] and r["bubbles"] for r in full),
          "泡と反射の同時動作未確認")
    check(full[-1] == play[-1] and updates == 5477, "撃破時の装備または更新数異常")
    return {"sha256": SHA, "updates": updates, "win_frame": play[-1]["frame"],
            "drops_frame_type": drops, "pickups_frame_update_weapon_force": pickups,
            "boss_flag_frame": next(r["frame"] for r in play if r["boss"]),
            "camera_stop_frame": next(r["frame"] for r in play if r["cam"] == 1334),
            "damage_frame_update_hp": damage, "stalled_frames": stalls}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mesen", type=Path)
    parser.add_argument("out", type=Path, help="新規ディレクトリ")
    parser.add_argument("--rom", type=Path, default=ROM)
    args = parser.parse_args()
    replay(args.mesen.resolve(), args.rom.resolve(), args.out.resolve())
    result = analyze(args.out / "frames.csv")
    (args.out / "summary.json").write_text(json.dumps(result, indent=2) + "\n", encoding="ascii")
    check(result == json.loads((ROOT / "reference.json").read_text(encoding="ascii")),
          "基準と差あり。summary.jsonを確認")
    print(f"OK  {result['updates']} updates, {len(result['stalled_frames'])} stalls, "
          f"clear at frame {result['win_frame']}")
