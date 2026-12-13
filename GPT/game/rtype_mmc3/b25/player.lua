local ref=REF_BOOL
local tape="PAD_DATA"
local n,k,bad=0,0,0
local z=ref and 0x6a2e or 0x607a
local function r(a)return emu.read(a,emu.memType.nesMemory) end
local function key(i)return tonumber(tape:sub(2*i-1,2*i),16) or 0 end
emu.addEventCallback(function()
 local t=key(k+1)
 emu.setInput({a=t&128~=0,up=t&8~=0,down=t&4~=0,left=t&2~=0,right=t&1~=0},0)
end,emu.eventType.inputPolled)
emu.addMemoryCallback(function() k=k+1 end,emu.callbackType.exec,ref and 0xe151 or 0xaa20)
emu.addMemoryCallback(function()
 if r(ref and 12 or 0x21)~=key(k) then bad=bad+1 end
end,emu.callbackType.exec,ref and 0xe164 or 0xaa33)
local win=false
emu.addEventCallback(function()
 n=n+1
 if n%600==0 or (r(z)==1 and not win) or n==6400 then
  if r(z)==1 then win=true end
  emu.log(table.concat({n,k,bad,r(z+8),r(z+9),r(z+29),r(z+11),r(z),r(z+1),r(z+4),r(z+5),r(z+14)},','))
 end
 if n==6400 then emu.stop(0) end
end,emu.eventType.endFrame)
