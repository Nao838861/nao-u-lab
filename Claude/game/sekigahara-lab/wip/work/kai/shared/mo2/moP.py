import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read(); a="  S.set = (t) => {\n"; assert s.count(a)==1
s=s.replace(a,"""  const GA = [[1.25, STRIDE.hwalk], [3.3, STRIDE.htrot], [5.6, STRIDE.hcant], [9.4, STRIDE.hrun]];
  const MO = (t) => { S.tp = Math.abs(S.t - t) > .2 ? t : Math.min(S.t, t); S.t = t; U.uTime.value = 500 + t; x.clearRect(0, 0, W, H); S.dof = 0; reset(); body.visible = skin.visible = false; rider.visible = true; TU.uPose.value = 1; TU.uClay.value = 0; S.fur = 1;
    const i = Math.min(3, Math.floor(t / 4)), a = t - i * 4, [v, L] = GA[i], z = (a - 2) * v * SC, u = z / (L * SC); put(z, v, ((u % 1) + 1) % 1); cam({ a: 1.38, d: 7.2, e: .03, at: [0, 1.25, .05], fov: 30, off: 0 }, z); };
  S.set = (t) => { if (window.__mo ?? 1) return MO(t);
""")
open(p,'w',encoding='utf-8',newline='\n').write(s)
