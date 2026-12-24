# 小早川の寝返りに大谷が気づいたら、本隊が向き直って迎えに出る。ぶつかった後の計算は変えない
import sys; S=sys.argv[1]; sys.path.insert(0,S)
from ed import *
b=J('battle'); NL='\r\n' if '\r\n' in b.t else '\n'; b.t=b.t.replace('\r\n','\n')
b.R("""  when('otani_meet', (S) => otaniClash(S)""","""  // 気づいて2分ほどで向き直り、来る道へ前進して待つ。待つ間も小早川の側を向く
  when('otani_turn', (S) => otaniClash(S) && S.t >= S.flags.betrayT + 100 && U(S, 'otani').order.type === 'hold', (S) => {
    const o = U(S, 'otani'), k = U(S, 'kobayakawa'), dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz);
    if (d < 420) return;
    o.homeFace = Math.atan2(dx, -dz) * 180 / Math.PI; S.flags.otaniSpeed = o.speed; o.speed = .32;
    setOrder(S, 'otani', { type: 'move', x: o.x + dx / d * 125, z: o.z + dz / d * 125 });
  });
  when('otani_meet', (S) => otaniClash(S)""")
b.R("""    (S) => setOrder(S, 'otani', { type: 'attack', target: 'kobayakawa', targets: ['kobayakawa'] }));
  const fromMatsuo""","""    (S) => { U(S, 'otani').speed = S.flags.otaniSpeed ?? U(S, 'otani').speed; setOrder(S, 'otani', { type: 'attack', target: 'kobayakawa', targets: ['kobayakawa'] }); });
  const fromMatsuo""")
b.t=b.t.replace('\n',NL); b.save(); print('p171 済')
