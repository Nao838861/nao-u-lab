"""Mesenで対空の呼び出し時間とバンク選択を記録。入力以外の操作はしない。"""

import subprocess
import sys
from pathlib import Path

src = Path(__file__).resolve().parent.parent / "b25"
lua = (src / "audit.lua").read_text("utf-8-sig")
lua = lua[: lua.index("local shots=")].replace(
    "if i==5800 then f:close();g:close();o:close();h:close();emu.stop(0) end", ""
)
assert "emu.stop" not in lua
lua += r"""
local m=assert(io.open(dir.."cycles.csv","w"))
local t=nil
local slow=0
local function now()return emu.getState()["cpu.cycleCount"] end
local function add(addr,func)emu.addMemoryCallback(func,emu.callbackType.exec,addr) end
add(0xd27e,function() t=now();slow=0 end)
add(0x92ea,function() if t then slow=1 end end)
add(0xd286,function()
 if t then
  m:write(table.concat({i,r(0xda),now()-t,slow},','),string.char(10))
  m:flush()
  t=nil
 end
end)
local select=0
local banks=assert(io.open(dir.."banks.bin","wb"))
emu.addMemoryCallback(function(a,v) select=v&7 end,emu.callbackType.write,0x8000)
emu.addMemoryCallback(function(a,v)
 if select>=6 then banks:write(string.char(v&63)) end
end,emu.callbackType.write,0x8001)
emu.addEventCallback(function()
 n=n+1
 if n==6400 then banks:close();m:close();f:close();g:close();o:close();h:close();emu.stop(0) end
end,emu.eventType.endFrame)
"""
Path("profile37.lua").write_text(lua, "utf8")
runner = (
    (src / "audit.py")
    .read_text("utf8")
    .replace("audit.lua", "profile37.lua")
    .replace("mode + tag", '"tim"+mode+tag')
    .replace("timeout=110", "timeout=350")
    .replace("timeout=130", "timeout=380")
)
Path("profile37_run.py").write_text(runner, "utf8")
ps = [
    subprocess.Popen([sys.executable, "profile37_run.py", r, "b36laser", "b37laser"])
    for r in ("best", "base")
]
rc = [p.wait() for p in ps]
assert rc == [0, 0]
