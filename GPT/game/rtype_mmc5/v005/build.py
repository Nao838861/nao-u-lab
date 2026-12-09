"""録画終端の画面とクリア後の処理を、検証済みの通常版に組み込む。"""
import hashlib
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
BASE = ROOT.parent / "v004" / "rtype-mmc5-v004.nes"
OUTPUT = ROOT / "R-Type-MMC5-Stage1.nes"
DIGITS = ["75557", "26227", "71747", "71717", "55711",
          "74717", "74757", "71111", "75757", "75717"]


def screen_data():
    source = Image.open(ROOT / "result-source.png").convert("RGB")
    canvas = Image.new("RGB", (256, 240))
    canvas.paste(source.crop((0, 0, 256, 186)), (0, 19))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((154, 98, 199, 112), fill="black")
    draw.text((128, 198), "START  -  PLAY AGAIN", font=ImageFont.load_default(size=10),
              anchor="mt", fill="#78baff")
    pixels = np.array(canvas).astype(int)
    colors = [[(0,0,0),(10,42,92),(39,129,209),(147,215,255)],
              [(0,0,0),(141,48,14),(225,156,47),(232,228,215)],
              [(0,0,0),(81,84,86),(146,152,151),(240,245,247)]]
    tiles = [bytes(16)]
    for digit in DIGITS:
        tiles.append(bytes(int(row) << 3 for row in "0"+digit+"00")*2)
    nametable = bytearray()
    attributes = bytearray(64)
    for ty in range(30):
        for tx in range(32):
            qx, qy = tx//2, ty//2
            pal = 1 if qx in (8,9) and qy in (8,9) else 2 if qx==8 and qy==7 else 0
            tile = pixels[ty*8:ty*8+8,tx*8:tx*8+8]
            indices = ((tile[:,:,None]-colors[pal])**2).sum(axis=3).argmin(axis=2)
            raw = b"".join(np.packbits((indices>>bit)&1,axis=1).tobytes() for bit in (0,1))
            if raw not in tiles:
                tiles.append(raw)
            nametable.append(tiles.index(raw))
            attributes[(ty//4)*8+tx//4] |= pal << ((qy%2)*4+(qx%2)*2)
    assert len(tiles)<=128
    return nametable+attributes, b"".join(tiles)


def build():
    rom = bytearray(BASE.read_bytes())
    assert hashlib.sha256(rom).hexdigest()=="c74587db3a0ccf6aba5b7d48e312e89a05a25d98bd07b34bc9bc7c9939780adc"
    screen, tiles = screen_data()
    with tempfile.TemporaryDirectory() as work:
        path = Path(work)
        (path/"screen.bin").write_bytes(screen)
        (path/"result.s").write_bytes((ROOT/"result.s").read_bytes())
        segments = [("HOOK",0x9fe5,27),("KILL",0xffef,11),("RESULT",0xc000,8192)]
        memory = "".join(f'{n}:start=${a:x},size={s},file="{n}.bin";' for n,a,s in segments)
        mapping = "".join(f"{n}:load={n},type=ro;" for n,_,_ in segments)
        (path/"cart.cfg").write_text("MEMORY {"+memory+"} SEGMENTS {"+mapping+"}")
        subprocess.run(["ca65","result.s","-o","result.o"],cwd=path,check=True)
        subprocess.run(["ld65","-C","cart.cfg","result.o"],cwd=path,check=True)
        def insert(offset, data):
            assert not any(rom[offset:offset+len(data)])
            rom[offset:offset+len(data)] = data
        for bank, offset, name in [(28,0x1fe5,"HOOK"),(31,0x1fef,"KILL"),
                                   (63,0x1fef,"KILL"),(49,0,"RESULT")]:
            insert(16+bank*8192+offset,(path/(name+".bin")).read_bytes())
    # Bank 190's low half is an empty overflow wall atlas in v004.
    insert(16+512*1024+190*4096,tiles)
    resident = 16+28*8192
    for offset, previous, replacement in [(0x166c,"200080","20e59f"),(0x10af,"a202a90bd00a","4cefff eaeaea")]:
        assert rom[resident+offset:resident+offset+len(bytes.fromhex(previous))]==bytes.fromhex(previous)
        rom[resident+offset:resident+offset+len(bytes.fromhex(previous))]=bytes.fromhex(replacement)
    OUTPUT.write_bytes(rom)


if __name__ == "__main__":
    build()
