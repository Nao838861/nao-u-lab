"""B31のパッド再生と画面記録を共用し、撃破状態と台座消去待ちも記録する。"""

import subprocess
import sys
from pathlib import Path

src = Path(__file__).resolve().parent.parent / "b31"
# B31と同じテスト用ファイルを作る。ROM名を渡さない場合は実行しない。
mode = sys.argv[1]
subprocess.run([sys.executable, src / "probe.py", mode], check=True)
path = Path("audit.lua")
script = path.read_text("utf8")
script = 'local mounts=assert(io.open(dir.."mounts.bin","wb"))\n' + script.replace(
    " published=i",
    """ published=i
 if not ref then
  mounts:write(block(emu.memType.nesMemory,0x61a3,21)..string.char(r(0x76f8)))
 end""",
).replace("frames:close()", "mounts:close();frames:close()")
path.write_text(script, "utf8")
subprocess.run([sys.executable, "measure.py", mode, *sys.argv[2:]], check=True)
