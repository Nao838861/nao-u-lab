# p312：まばたきで、まぶたの面の向き（法線）も閉じた形に合わせる。p311 の後に、写しの根で  python p312.py <ed.pyのフォルダ>
# 閉じた形の法線を頭を組む時に一度だけ計算し、開いた形との差を武将の近景の部品だけに持たせる（1頂点 4 バイト）。足軽の m3（顔の平たさ）はそのまま
import sys; sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else 'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai')
from ed import J
k = J('kao')
k.R("  return { g: [mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv), cornea(", """  const fm = mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv); { const q = new Float32Array(p.length); for (let i = 0; i < q.length; i++) q[i] = p[i] + m5[i]; const A = fm.attributes.normal.array, Z = normalsOf(q, K.ix), D = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) D[i * 4 + d] = Math.round((Z[i * 3 + d] - A[i * 3 + d]) * 63.5); fm.setAttribute('m3', new THREE.BufferAttribute(D, 4, true)); } // まばたきで閉じた時の法線との差（半分の値）
  return { g: [fm, cornea(""")
k.save()
l = J('lords')
l.R("if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 3)); } all.push(...hd.g); }", "if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 3)); } all.push(...hd.g); for (const g of all) if (!g.attributes.m3) g.setAttribute('m3', new THREE.BufferAttribute(new Int8Array(g.attributes.position.count * 4), 4, true)); }")
l.save()
t = J('troops')
t.R("+m3*fw.w+m4*yell+m5*(1.-smoothstep(.0,.035,abs(bl-.05)))*(1.-yell); }", "+m4*yell; float bk=(1.-smoothstep(0.,.035,abs(bl-.05)))*(1.-yell); p+=m5*bk; if(type==7) n=normalize(n+m3*bk*2.); else p+=m3*fw.w; } // 武将の m3 は、まぶたを閉じた時の法線との差")
t.save()
