"""MesenでOAMを組み立てる順番と選択元をゲーム更新ごとに記録する。"""

import subprocess
import sys
from pathlib import Path

src = Path(__file__).resolve().parent.parent / "b25"
lua = (src / "audit.lua").read_text("utf-8-sig")
lua = lua[: lua.index("local shots=")].replace(
    "if i==5800 then f:close();g:close();o:close();h:close();emu.stop(0) end", ""
)
lua += r"""
local m=assert(io.open(dir.."order.bin","wb"))
local seq={}
local function add(addr,func)emu.addMemoryCallback(func,emu.callbackType.exec,addr) end
local function note(a) if #seq<48 then table.insert(seq,a) end end
local function slot()
 local s=emu.getState()
 note(s["cpu.y"]+16)
end
add(ref and 0xc29e or 0xdfa0,slot)
for j,pc in ipairs(ref and {0xc24f,0x9594,0xbf51,0x9708,0xc262,0x97d4,0xa00b} or {0x8018,0xb5b4,0xb20a,0xa8ac,0xb2d6,0xdf71}) do
 add(pc,function() note(64+j) end)
end
add(ref and 0x958c or 0xaa18,function()
 if i==0 then return end
 local v=ref and {0x6b2,0xbe,0x6fe2,0x6fe3,0x6a44,0x6b4,0x6b5,0x6be} or {0x18,0x88,0x6ce0,0x6ce1,0x6094,0x1c,0x37,0x3c}
 local s=""
 for _,a in ipairs(v) do s=s..string.char(r(a)) end
 for _,a in ipairs(ref and {0x69fc,0x6a06,0x6a6e,0x6a1a} or {0x6048,0x6052,0x60ba,0x6066}) do
 s=s..block(emu.memType.nesMemory,a,10) end
 m:write(s,string.char(table.unpack(seq)),string.rep(string.char(0),48-#seq))
 seq={}
end)
emu.addEventCallback(function()
 n=n+1
 if n==6400 then m:close();f:close();g:close();o:close();h:close();emu.stop(0) end
end,emu.eventType.endFrame)
"""
Path("order38.lua").write_text(lua, "utf8")
runner = (
    (src / "audit.py")
    .read_text("utf8")
    .replace("audit.lua", "order38.lua")
    .replace("mode + tag", '"seq"+mode+tag')
    .replace("timeout=110", "timeout=350")
    .replace("timeout=130", "timeout=380")
)
Path("order38.py").write_text(runner, "utf8")
ps = [
    subprocess.Popen([sys.executable, "order38.py", r, *sys.argv[1:]])
    for r in ("best", "base")
]
rc = [p.wait() for p in ps]
assert rc == [0, 0]
