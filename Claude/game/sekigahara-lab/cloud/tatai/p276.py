# 写しの根で実行。p276（控えの槍）：p272・p273 の後に当てる。控えの槍足軽は、寝かせた槍の先に人がいる間、槍を立てて待つ（元からある、立てる・下ろすの動きを使う）。
# 触るのは site/js/agents.js だけ
import io
def sub(p,L):
    s=io.open(p,encoding='utf-8',newline='').read()
    for a,b in L:
        a=a.replace('\n',nl); b=b.replace('\n',nl); assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    io.open(p,'w',encoding='utf-8',newline='').write(s)
A='site/js/agents.js'
nl='\r\n' if '\r\n' in io.open(A,encoding='utf-8',newline='').read() else '\n'
sub(A,[
 ("  function guard(a, want) {","""  // 控えの者の槍の先に人がいるか。いれば立て、空いて 3〜6 秒たてば下ろす
  function tight(a) { if (a.sword || a.st !== 'support' || a.role === 'F' || a.gang || a.mate) return a.hi = false; if (now > (a.hk ?? 0)) { a.hk = now + rnd(.3, .6); if (lane(a, a.x, a.z, { x: a.x + sin(a.yaw) * 6.9, z: a.z + cos(a.yaw) * 6.9 }, a.hi ? .9 : .6)) { a.hi = true; a.hu = now + rnd(3, 6); } else if (now > (a.hu ?? 0)) a.hi = false; } return a.hi; }
  function guard(a, want) {"""),
 ("a.gw ??= now + rnd(1, 5); if (now > a.gw)","a.gw ??= now + (a.hi ? rnd(0, .5) : rnd(1, 5)); if (now > a.gw)"),
 ("if (!rush && !guard(a, true)) {","if (!rush && !guard(a, !tight(a)) && !a.gang) {"),
 ("&& !a.G.brk && a.set > 6 && (a.st === 'meas'","&& !a.G.brk && (a.set > 6 || a.hi) && (a.st === 'meas'"),
 ("now > g.next && !a.bl &&","now > g.next && a.set > 6 && !a.bl &&"),
 ("if (A.still && a.st !== 'rout') { a.up = 1; return; }","if ((A.still && a.st !== 'rout') || a.hi) { a.up = A.still ? 1 : min(1, (a.up ?? 1) + dt * 2); return; }"),
])
