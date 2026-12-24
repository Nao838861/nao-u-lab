# p233：竹矢来（笹尾山の柵、433枠×2,408三角形）に、節を省いた遠い段（156三角形）を足す。いちばん近い枠までの距離で、枠の太さのずれ（13mm）が画面で 0.5px 未満になる所から替える。W.fenceLod=false で切
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
w=J('world')
w.R("mesh: inst(mergeGeometries(by), pal, 1), panels:","mesh: W.palFar(inst(mergeGeometries(by), pal, 1), pal), panels:")
w.R("  W.lod = (view, cam, bias) => {","""  let PF = null; W.fenceLod = true;
  W.palFar = (m, pal) => { const rod = (r, L, col, x, y, z, rz) => { const q = sp(new THREE.CylinderGeometry(r * .99, r * .99, L, 5, 1, true), col, x, y, z, { rz }), C = q.attributes.color; for (let i = 0; i < C.count; i++) C.setXYZ(i, C.getX(i) * .92, C.getY(i) * .92, C.getZ(i) * .87); return q; }; // 色は節と濃淡をならした平均
    const g = mergeGeometries([rod(.046, 3.6, '#8f8a60', 0, 1.7, 0, .62), rod(.05, 3.6, '#7f7b54', .02, 1.7, .09, -.62), rod(.048, 3.6, '#968e68', .75, 1.7, 0, .6), rod(.045, 3.6, '#85805a', .75, 1.7, .09, -.64), rod(.042, 1.7, '#77734e', .35, .95, .15, Math.PI / 2), rod(.042, 1.7, '#7a7450', .35, 2.2, .15, Math.PI / 2), ...[[0, 1.72], [.75, 1.72], [.37, 1.2], [.37, 2.24]].map(([x, y]) => sp(new THREE.TorusGeometry(.082, .016, 3, 4), '#4a3d2a', x, y, .07, { ry: Math.PI / 2 }))]);
    const f = new THREE.InstancedMesh(g, m.material, m.count); f.instanceMatrix = m.instanceMatrix; f.instanceColor = m.instanceColor; f.frustumCulled = false; f.visible = false; f.userData.shMax = m.userData.shMax; f.renderOrder = m.renderOrder; scene.add(f); PF = { m, f, pal }; return m; };
  const palLod = (cam) => { if (!PF) return; const e = U.uCam.value; let d = 1e9; for (const [x, z] of PF.pal) d = Math.min(d, Math.hypot(x - e.x, z - e.z)); const far = W.fenceLod && d > 90 / Math.min(1, Math.tan((W.fovNow ?? 38) * Math.PI / 360) / .344); if (cam.isPerspectiveCamera) W.fovNow = cam.fov; PF.f.count = PF.m.count; PF.f.visible = far; PF.m.visible = !far; };
  W.lod = (view, cam, bias) => { palLod(cam);""")
w.save()
