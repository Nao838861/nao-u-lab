# p225：描く順を、手前に来やすい物（毛並み→寄りの兵→兵→木と建物→草→地形）の順にする。隠れる地面の重い画素計算が省ける（画は同じ）
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
t=J('troops')
t.R("m.userData.shMax = 2; scene.add(m); meshes.push({ m, t, l, buf: {} });","m.userData.shMax = 2; m.renderOrder = -.8 + l * .01; scene.add(m); meshes.push({ m, t, l, buf: {} });")
t.R("scene.add(m); HM[t] = {","m.renderOrder = -.9; scene.add(m); HM[t] = {")
t.R("m.visible = false; scene.add(m); LOW[id] =","m.visible = false; m.renderOrder = -.8; scene.add(m); LOW[id] =")
t.R("m.visible = false; scene.add(m); NEAR.set(id,","m.visible = false; m.renderOrder = -.9; scene.add(m); NEAR.set(id,").save()
w=J('world')
w.R("W.terrain.frustumCulled = false; scene.add(W.terrain);","W.terrain.frustumCulled = false; W.terrain.renderOrder = 1; scene.add(W.terrain);")
w.R("m = new THREE.Mesh(mergeGeometries(g), base); m.frustumCulled = false;","m = new THREE.Mesh(mergeGeometries(g), base); m.renderOrder = 1; m.frustumCulled = false;")
w.R("m = new THREE.Mesh(g, terrMat(part, grid)); m.frustumCulled = false;","m = new THREE.Mesh(g, terrMat(part, grid)); m.renderOrder = 1; m.frustumCulled = false;")
w.R("side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.shMax = sh;","side: THREE.DoubleSide })); m.renderOrder = .5; m.frustumCulled = false; m.userData.shMax = sh;").save()
