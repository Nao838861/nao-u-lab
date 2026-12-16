"""容量削減版で対空レーザーの合成に使う8×8の絵を数える。"""
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
import numpy as np

ROM = Path(__file__).resolve().parents[2]/'game/rtype_mmc3/baseline/R-Type-MMC5-PRG736-13p75Mbit.nes'


@lru_cache(1)
def totals():
    raw = ROM.read_bytes()
    if sha256(raw).hexdigest() != 'a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d':
        raise ValueError('集計対象の容量削減版ROMと一致しません')
    prg = raw[16:16+736*1024]
    # この版の波形32コマと直線5コマ。末尾のポインタ表でも境界を照合する。
    pos = 246224
    pointers = []
    banks = set()
    for _ in range(37):
        pointers.append(0xc000 + pos % 0x2000)
        while prg[pos] != 255:
            x, y, bank = prg[pos:pos+3]
            assert x < 7 and y < 7
            banks.add(bank)
            pos += 3
        pos += 1
    assert prg[pos:pos+74] == bytes(p & 255 for p in pointers) + bytes(p >> 8 for p in pointers)
    assert banks == set(range(2, 43))

    planes = np.unpackbits(np.frombuffer(raw[-1024*1024:], dtype='u1')).reshape(4,64,256,2,8,8)
    tiles = planes[:,:,:,0] + 2*planes[:,:,:,1]
    # タイル番号0は無地。この上の光を、各グループの元絵に重ね直す。
    # v004/assets.py の composite と同じ変換で、他用途に転用された枠を除く。
    masks = tiles[0,sorted(banks),0]
    base = np.array([0,0,1,2], dtype='u1')[tiles[:,0]]
    assert not base[0,0].any()
    actual = tiles[:,sorted(banks)]
    matches = (actual == np.where(masks[:,None], masks[:,None], base[:,None])).all(axis=(-1,-2))
    assert (matches == matches[:,0:1]).all()
    pictures = {tile.tobytes() for tile in actual[matches]}
    return int(matches.sum()), len(pictures), actual.shape[0]*len(banks)*4


if __name__ == '__main__':
    slots, unique, kb = totals()
    print(f'合成と一致 {slots:,} 枠、異なる絵柄 {unique:,} パターン、参照範囲 {kb} KB')
