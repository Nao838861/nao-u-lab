local out=assert(io.open(dir.."ending.bin","wb"))
local snd=assert(io.open(dir.."sfx.csv","w"))
local win=nil
local function ram(a,count)return block(emu.memType.nesMemory,a,count)end
emu.addMemoryCallback(function(a,v)
 if win and a~=0x4014 and a~=0x4016 then snd:write(n-win,",",a,",",v,",",emu.getState()["cpu.pc"],"\n") end
end,emu.callbackType.write,0x4000,0x4017)
emu.addEventCallback(function()
 if not win and r(z)==1 then win=n end
 if win then
  local age=n-win
  out:write(string.pack("<I2I2I2",i,n,age)..ram(0,64)..ram(0x6000,64)..block(emu.memType.nesPpuMemory,0x2000,2048)..block(emu.memType.nesPaletteRam,0,32)..ram(512,256))
  if age==255 then out:close();snd:close();emu.stop(0)end
 end
end,emu.eventType.endFrame)
