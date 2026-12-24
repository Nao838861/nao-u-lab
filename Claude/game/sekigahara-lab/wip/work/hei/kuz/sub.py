import io,re
T=[(0.4,3.8,"17万人の兵を、\nどう動かしているのか","How do you move\n170,000 soldiers?"),
(4.3,8.8,"まず、軍勢を71の隊に分ける。\nどこへ進むかは、隊ごとに決める","The army is split into 71 units.\nEach unit decides where to go."),
(9.2,12.4,"近づくと、隊は\n小さな組に分かれている","Move closer, and each unit\nis made of small groups."),
(13.0,18.2,"約40人で1組、全部で4,289組。\n減った人数と疲れは、組ごとに計算","About 40 men each, 4,289 groups in all.\nLosses and fatigue are tracked per group."),
(18.7,21.2,"さらに寄ると、\n1人ずつになる","Closer still:\none soldier at a time."),
(21.7,26.6,"兵は、自分の組を少し遅れて追い、\n隣とぶつからない所へ動く","Each soldier follows the group a moment\nlater, and keeps clear of the others."),
(27.2,33.6,"目の前の兵（この場面では約900人）は、\n相手を選び、打つ、受けるを自分で決める","The nearest men, about 900 in this shot,\npick a target and decide when to strike or block."),
(34.4,37.7,"では、軍勢は\nなぜ崩れるのか","So why does\nan army collapse?"),
(38.3,42.7,"色つきが西軍、灰色は敵の東軍。\n赤い組ほど、人が減っている","Color is the West army, gray is the enemy.\nRedder groups have lost more men."),
(43.0,46.7,"人が減ると、\n隊の士気が下がる","As men are lost,\nthe unit's morale drops."),
(47.4,50.7,"色を、隊の士気に替える。\n青は高く、赤は低い","Now the color shows morale.\nBlue is high, red is low."),
(51.0,53.8,"人が減るほど、\n小西隊は赤くなる","The more men Konishi loses,\nthe redder it gets."),
(54.1,58.0,"この段差は、大谷隊が崩れた時に\n下げると決めた分","This step is a rule we set: when\nOtani breaks, Konishi loses morale."),
(58.1,60.3,"0.18を切ると、\n隊は崩れる","Below 0.18,\na unit breaks."),
(60.4,64.0,"小西隊は、13:23。\nこの時刻は書いていない","Konishi: 13:23.\nThat time is not scripted."),
(64.1,68.7,"1,100m以内の味方は、\n近いほど大きく士気が下がる","Allies within 1,100 m lose morale too.\nThe closer they are, the more they lose."),
(69.0,71.9,"宇喜多の2つの備が、\nすぐ続いて崩れた","Two parts of the Ukita army\nbreak right after."),
(72.3,77.3,"小西が抜け、宇喜多の側面が開く。\n13:39、本隊も0.18を切った","With Konishi gone, Ukita's flank is open.\nAt 13:39 the main body drops below 0.18."),
(77.7,83.6,"残りの3つの備が続く。この順番と間は、\n計算ではなく、こちらで決めた","The other three parts follow. Their order\nand delays are set by hand, not computed."),
(84.3,87.8,"石田隊は14:31。\n士気が0.18を切った時","Ishida breaks at 14:31,\nwhen its morale drops below 0.18."),
(88.2,93.5,"崩れる時刻は、書き込んでいない。\n強さと規則を、通説に合うよう調整した","No collapse time is scripted. Strengths and\nrules are tuned to follow accepted history.")]
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t%3600//60,t%60,round(t%1*1000)); p=0
for k,n in((2,'ja'),(3,'en')): io.open(f'out/ikusa_v3_{n}.srt','w',encoding='utf-8',newline='\n').write('\n'.join(f'{i+1}\n{f(q[0])} --> {f(q[1])}\n{q[k]}\n' for i,q in enumerate(T)))
for a,b,j,e in T:
    cj=len(re.sub('[、。\n]','',j))/(b-a); ce=len(e.replace('\n',' '))/(b-a); wj=max(map(len,j.split('\n'))); we=max(map(len,e.split('\n')))
    if cj>6.05 or ce>18 or wj>24 or we>50 or a<p: print('要直し',a,round(cj,1),round(ce,1),wj,we)
    p=b
