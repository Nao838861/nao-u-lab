import io,re
T=[(0.4,4.3,"この合戦の流れが合っているか、\nどう確かめるのか","How do we know a battle\nof 170,000 men went right?"),
(5.0,9.4,"人の目で全部は見られない。\n通説の流れを、35項目の検査にした","Nobody can watch it all.\nThe known story became 35 checks."),
(9.8,14.0,"寝返りの時刻、崩れる順番、勝敗。\n計算を直すたびに、自動で調べる","When they turn, who falls first, who wins.\nEvery change is tested automatically."),
(14.4,18.3,"史料との照合ではない。\n採った通説から外れないための検査","Not a comparison with records:\nit guards the accepted story we chose."),
(19.0,23.8,"最初の頃、小西隊は10時44分に崩れた。\n寝返りは、12時06分なのに","At first Konishi collapsed at 10:44,\nlong before the betrayal at 12:06."),
(24.2,28.1,"陣から350m前へ出て、\n守りの補正が届いていなかった","He had moved 350 m forward,\nout of reach of his defense bonus."),
(28.6,33.9,"補正の範囲を150mから400mに広げた。\n13時20分まで持ち、検査も通った","The bonus now reaches 400 m, not 150.\nHe holds until 13:20, and the check passes."),
(35.0,39.3,"次は、人の指摘。1万7千人が\n一塊で動くのは、無理がある","Then a note from a person:\n17,000 men should not move as one block."),
(39.7,43.8,"六つの隊に分け、それぞれが\n戦い、退くようにした","So we split them into six units\nthat fight and retreat on their own."),
(44.5,49.6,"すると、六隊が離れて散った。\n大軍がいるように見えない","But the six drifted apart.\nIt no longer looked like a large army."),
(50.0,56.1,"「550m以内にいる」という検査を足すと、\nこの版は落ちた","We added a check: stay within 550 m.\nThis version failed it."),
(56.7,61.0,"持ち場の近くで戦い、\n押されたら本隊のそばへ下がる","Now they fight near their posts\nand fall back to the main unit."),
(61.3,65.3,"離れても480mまで。\n検査も通った","At most 480 m apart.\nThe check passes."),
(65.9,71.2,"ところが、直した事で別の問題が出た。\n小西と宇喜多が、同じ分に崩れる","But the fix made a new problem.\nKonishi and Ukita now fall in the same minute."),
(71.6,75.9,"大谷隊が崩れた動揺が、\n両方へ同時に伝わっていた","The shock of Otani's fall\nreached both of them at once."),
(76.4,83.7,"宇喜多へは、小西が十分に退いてから伝える。\n差は4分になり、もう一度直して18分になった","Ukita is now shaken only after Konishi pulls back.\n4 minutes apart, and after one more fix, 18."),
(84.4,88.7,"兵の歩き方にも検査がある。\n陣幕を通り抜けた回数を数える","Soldiers are tested too.\nThis one counts walks through a curtain."),
(89.1,94.1,"兵は持ち場へまっすぐ歩くだけで、\n幕がある事を知らなかった","Each man walked straight to his place.\nHe did not know a curtain was there."),
(94.6,99.3,"障害物の地図を全員が読むようにすると、\nよけて歩くようになった","Now every man reads a map of obstacles\nand walks around them."),
(99.8,103.1,"一度では出来なかった。\n検査に落ち、直す。その繰り返し","It did not work the first time.\nFail, fix, and fail again."),
(103.4,107.4,"良さそうな案でも、\n検査に落ちた物は捨てた","Promising ideas that failed\nthe checks were dropped."),
(107.9,116.1,"この動画を作る間にも、2つ落ちた。検査が、\n計算上の位置ではなく、描く位置を見ていた","Two failed while we made this film. The check itself\nread where men are drawn, not where they are computed."),
(116.8,125.5,"隊の強さは、通説の順番と時刻に合うよう調整。\n崩れる時刻そのものは、書いていない","Unit strength was tuned to fit the accepted order.\nNo collapse time is written anywhere.")]
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t%3600//60,t%60,round(t%1*1000)); p=0
for k,n in((2,'ja'),(3,'en')): io.open(f'out/tashikame_v1_{n}.srt','w',encoding='utf-8',newline='\n').write('\n'.join(f'{i+1}\n{f(q[0])} --> {f(q[1])}\n{q[k]}\n' for i,q in enumerate(T)))
for a,b,j,e in T:
    cj=len(re.sub('[、。\n]','',j))/(b-a); ce=len(e.replace('\n',' '))/(b-a); wj=max(map(len,j.split('\n'))); we=max(map(len,e.split('\n')))
    if cj>7 or ce>19.5 or wj>24 or we>56 or a<p: print('要直し',a,round(cj,1),round(ce,1),wj,we)
    p=b
