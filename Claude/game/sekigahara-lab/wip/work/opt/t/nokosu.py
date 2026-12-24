import os,glob,numpy as np; from PIL import Image
from concurrent.futures import ThreadPoolExecutor
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; O=B+'nokosu/'; os.makedirs(O,exist_ok=True); J=[]
N={'ab_g1':'taba_mae','ab_v_g15':'taba_ato','ab_v_L5':'lod_v1','ab_v_M5':'lod_v2','ab_v_N5':'lod_v2saku','ab_v_P5':'lod_v3','ab_v_R5':'lod0_seikai'}; S=['盆地','中空','乱戦','騎馬','開戦','武将']
for d,n in N.items():
    for f in glob.glob(f'{B}out/{d}/?.rgb'): J.append((f,f'{O}{n}_{f[-5]}{S[int(f[-5])]}.png'))
for f in glob.glob(B+'out/cmp/*/s_base.rgb')+glob.glob(B+'out/cmp/*/s_vol.rgb'):
    if '武将' in f or '開戦' in f: J.append((f,O+'kiri_'+os.path.basename(os.path.dirname(f))+'_'+os.path.basename(f)[2:-4]+'.png'))
def go(j):
    if not os.path.exists(j[1]): Image.fromarray(np.fromfile(j[0],np.uint8).reshape(2160,3840,3)[::-1]).save(j[1])
    return np.array_equal(np.asarray(Image.open(j[1])),np.fromfile(j[0],np.uint8).reshape(2160,3840,3)[::-1])
with ThreadPoolExecutor(8) as e: r=list(e.map(go,J)); print(len(r),'枚','全部一致' if all(r) else '不一致あり'); open(O+'ok.txt','w').write('ok' if all(r) else 'ng')
