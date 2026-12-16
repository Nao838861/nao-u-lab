"""各ROMへ同じ入力列を送り、該当更新のMesen出力をそのまま保存する。"""

import subprocess
import sys
from pathlib import Path

tools = Path(__file__).resolve().parent.parent / "b25"
starts = (923, 2292, 2504, 3151, 3543, 4918)
extras = (
    1345,
    1422,
    2124,
    2250,
    2420,
    2600,
    2670,
    2810,
    2880,
    3046,
    3047,
    3100,
    3400,
    3450,
    3640,
    3700,
    3910,
    4050,
    4120,
    4200,
    4300,
    4400,
    4450,
    4482,
    4500,
    4530,
    4580,
    4600,
    4640,
    4700,
    4720,
    4752,
    4800,
    4900,
    5080,
    5114,
    5200,
    5280,
    5400,
)
ids = sorted(set(extras).union(*(range(i, i + 96) for i in starts)))
if __name__ == "__main__":
    src = (tools / "audit.lua").read_text(encoding="utf-8-sig")
    a = src.index("ipairs({") + 8
    b = src.index("}) do shots", a)
    Path("audit.lua").write_text(
        src[:a] + ",".join(map(str, ids)) + src[b:], encoding="utf8"
    )
    runner = (
        (tools / "audit.py")
        .read_text(encoding="utf-8-sig")
        .replace("Executor(3)", "Executor(7)")
        .replace("timeout=110", "timeout=320")
        .replace("timeout=130", "timeout=340")
    )
    Path("measure.py").write_text(runner, encoding="utf8")
    subprocess.run([sys.executable, "measure.py", *sys.argv[1:]], check=True)
