import sys, os, subprocess, shutil, json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

root = Path.cwd()


def run(tag):
    d = root / (mode + tag)
    d.mkdir(exist_ok=True)
    src = Path(os.getenv("MESEN_HOME", "D:/HomeBrew/Mesen"))
    for f in [src / "Mesen.exe", *src.glob("*.dll")]:
        if not (d / f.name).exists():
            shutil.copy2(f, d / f.name)
    (d / "settings.json").write_text(
        json.dumps(
            {
                "Debug": {"ScriptWindow": {"AllowIoOsAccess": True}},
                "Nes": {"Port1": {"Type": "NesController"}},
            }
        )
    )
    s = Path("audit.lua").read_text(encoding="utf-8-sig")
    s = s.replace("i==5800", "i==" + str(stop))
    ref = tag == "ref"
    s = (
        f'local ref={str(ref).lower()}\nlocal dir="{d.as_posix()}/"\nlocal tape="{Path(tapefile).read_bytes().hex()}"\n'
        + s
    )
    (d / "active.lua").write_text(s, encoding="utf8")
    r = subprocess.run(
        [
            d / "Mesen.exe",
            "--testrunner",
            "--timeout=110",
            "--donotsavesettings",
            "--enableStdout",
            root / (tag + ".nes"),
            d / "active.lua",
        ],
        cwd=d,
        timeout=130,
        creationflags=subprocess.CREATE_NO_WINDOW,
        capture_output=True,
    )
    (d / "mesen.log").write_bytes(r.stdout + r.stderr)
    r.check_returncode()
    print(tag, r.returncode, (d / "log.csv").read_text().splitlines()[-1], flush=True)


mode = sys.argv.pop(1)
tapefile, stop = {"base": ("final0.pad", 5800), "best": ("max.pad", 5560)}[mode]
if __name__ == "__main__":
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(run, sys.argv[1:]))
