local win=nil
local out=assert(io.open(dir.."demo.bin","wb"))
local irq=assert(io.open(dir.."irq.csv","w"))
if not ref then
 emu.addMemoryCallback(function(a,v)
  if i>=3706 and r(6)==2 then
   local st=emu.getState()
   local pc=st["cpu.pc"]
   if pc>=0xb10d and pc<0xb15c then
    irq:write(table.concat({i,n,st["ppu.scanline"],st["ppu.cycle"],pc,v},","),"\n")
   end
  end
 end,emu.callbackType.write,0x8001)
end
emu.addEventCallback(function()
 if not win and r(z)==1 then win=n end
 local age=win and n-win or -1
 if win then
  out:write(string.pack("<I2I2I2",i,n,age)..block(emu.memType.nesMemory,0,64)..block(emu.memType.nesMemory,512,256)..block(emu.memType.nesPaletteRam,0,32)..block(emu.memType.nesPpuMemory,0x2000,2048)..string.char(r(ref and 0x316 or 0x790)))
 end
 if age==160 or age==404 or age==700 or age>=0 and age%20==0 or visible==1392 or visible==1440 or visible==4490 then
  local f=assert(io.open(dir..(win and "end"..age or visible)..".png","wb"))
  f:write(emu.takeScreenshot());f:close()
 end
 if age==770 then out:close();irq:close();f:close();g:close();h:close();o:close();emu.stop(0) end
end,emu.eventType.endFrame)
