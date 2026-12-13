if not ref then
 local out=assert(io.open(dir.."arc.bin","wb"))
 local function ram(a,n) return block(emu.memType.nesMemory,a,n) end
 emu.addMemoryCallback(function()
  if i>0 and i<=3707 then
   out:write(string.char(r(0xc8),r(0x1c),r(0x76ff),r(0x76f9),r(0x34),r(0x76fc),r(0x632d),r(0x76fd))..ram(0x6206,288)..ram(0x7000,54)..ram(0x7100,54)..ram(0x7200,54))
   if i==3707 then out:close() end
  end
 end,emu.callbackType.exec,0xaa18)
end
