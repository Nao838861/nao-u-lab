# 動画② 描画と最適化。似た話を隣に並べ、部を3つに分ける。文字は (日本語, 英語)
# s（字幕）は、前の章とのつながりがある時だけ。問いは画面に日本語で出るので、字幕では繰り返さない
PARTS=[(('1枚の絵を、どう描くか','How one frame is drawn'),[('G-buffer','G-buffer'),('影','Shadows'),('質感','Surfaces'),('霧と雲','Fog & clouds'),('ポストプロセス','Post process')]),
 (('戦場を満たすもの','What fills the battlefield'),[('群衆','Crowd'),('馬の毛並み','Horse coat'),('地形','Ground')]),
 (('速くする','Making it fast'),[('4K 60 fps','4K 60 fps')])]
C=[dict(i=0,v='byouga_1-2_v1',j='byouga_1-2_ja',t=3.75,q=('光を当てる前に、何を書き込むか','What is stored before lighting?'),s=None),
 dict(i=1,v='kage_v1',j='kage_ja',t=4.1,q=('影は、どう描いているのか','How are the shadows drawn?'),s=['ライティングの2段目にあった影を、\n詳しく見ていく']),
 dict(i=2,v='sozai_v1',j='old_sozai_ja',t=3.85,q=('鎧や肌の質感は、どう作っているのか','How do the surfaces look real?'),s=['光と影の次は、\nそれを受ける表面']),
 dict(i=3,v='kiri_v1',j='kiri_ja',t=4.1,q=('霧、硝煙、雲は、どう描いているのか','How are fog, smoke and clouds drawn?'),s=['表面の次は、\nその手前にある空気']),
 dict(i=5,v='gunshu_1_v3',j='gunshu_1_v3_ja',t=4.2,q=('17万人を、どうやって動かしているのか','How do 170,000 soldiers move?'),s=None),
 dict(i=7,v='chi_v1',j='chi_ja',t=3.95,q=('この地面は、どうやって作ったのか','How is this ground made?'),s=['次は、その兵たちが\n立つ地面'])]
