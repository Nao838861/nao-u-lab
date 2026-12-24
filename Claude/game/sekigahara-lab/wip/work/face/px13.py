def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[("  return H._kao = { S, Y,","  yellAt = yell; return H._kao = { S, Y,"),("/** 全員で共有する下ごしらえ","/** 叫ぶ時の顎の動き（曲げる前の x, y → ずれ） */\nexport let yellAt = null;\n/** 全員で共有する下ごしらえ")])
ed('n2/site/js/lords.js',[("hairdo, HIMO } from","hairdo, HIMO, yellAt } from"),
 ("const H = B.HEA, r = m.r, V3 = (p) => new THREE.Vector3(...p), kn = V3(m.k);","const H = B.HEA, r = m.r, V3 = (p) => new THREE.Vector3(...p), kn = V3(m.k), k0 = ps.length, J = yellAt?.(0, 1.432) ?? [0, 0, 0];"),
 ("for (const s of [0, 1]) knot(V3(m.p[s].at(-1)), r * 1.7, 2); }","for (const s of [0, 1]) knot(V3(m.p[s].at(-1)), r * 1.7, 2); for (let i = k0; i < ps.length; i++) { const P = ps[i].attributes.position, M = new Float32Array(P.count * 3); for (let j = 0; j < P.count; j++) { const w = st(1.478, 1.436, P.getY(j)) * st(.004, .044, P.getZ(j)); for (let d = 0; d < 3; d++) M[j * 3 + d] = J[d] * w; } ps[i].setAttribute('m4', new THREE.BufferAttribute(M, 3)); } } // 叫ぶ時は、顎の下の紐も顎に付いて下がる")])
