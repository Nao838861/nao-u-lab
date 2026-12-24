import io,re
T=[(0.3,3.5,"一人の兵は、\n何を考えているのか","What is one soldier\nthinking?"),
(3.9,7.7,"少し前。宇喜多隊の槍の足軽。\nまだ後ろで、出番を待つ","Moments earlier. A Ukita spearman\nwaits behind the front row."),
(8.0,10.6,"前の仲間が倒れ、\n出番が来た","A man in front falls.\nNow it is his turn."),
(11.0,14.8,"時間を止める。\n敵799人に、1人ずつ点を付ける","Time stops here.\nEach of 799 enemies gets a score."),
(15.1,18.4,"点は、距離に条件を足した数。\n低い相手を選ぶ","Score is distance plus penalties.\nHe wants the lowest one."),
(18.7,22.8,"いちばん近いAは、味方が\nついているので4.5を足す","A is the closest, but a friend is\nalready on him. That adds 4.5."),
(23.1,25.8,"最小は、少し遠いD。\nこの相手に決めた","D is farther, but scores lowest.\nHe picks D."),
(26.0,28.9,"走って近づき、\n槍の届く間合いで止まる","He runs in and stops\nat spear reach."),
(29.1,32.5,"ところがDは、もう別の仲間と\n一騎打ちの最中","But D is already\nin a duel with someone else."),
(32.7,36.7,"くじは、一騎打ち。でも空いた\n敵がいないので、突くだけ","The draw says duel, but no enemy\nis ready. So he only strikes."),
(38.6,43.4,"別の敵が、近くまで来て構えた。\n次のくじで、一騎打ちに決まる","Another enemy steps in, ready to fight.\nThe next draw makes it a duel."),
(43.9,50.2,"勝つのは、気力と運の合計が高い方。\n動きは、用意した二人一組の型から選ぶ","Nerve plus luck: the higher total wins.\nThe moves come from prepared two-man sequences."),
(51.2,55.6,"この場面では約1,300人が、\n同時に、別々に判断している","In this shot, about 1,300 men nearby\nare deciding at the same moment."),
(56.2,61.4,"待つ、選ぶ、打ち合う、下がる。\n色は、それぞれの今の状態","Wait, pick, fight, fall back.\nColor shows what each man is doing."),
(62.3,70.4,"点や割合は、史料の数字ではなく、こちらで決めた。\nこの兵の値は、計算のまま","The scores and odds are our choices, not from records.\nThis soldier's values are straight from the run.")]
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t%3600//60,t%60,round(t%1*1000)); p=0
for k,n in((2,'ja'),(3,'en')): io.open(f'out/kangae_v2_{n}.srt','w',encoding='utf-8',newline='\n').write('\n'.join(f'{i+1}\n{f(q[0])} --> {f(q[1])}\n{q[k]}\n' for i,q in enumerate(T)))
for a,b,j,e in T:
    cj=len(re.sub('[、。\n]','',j))/(b-a); ce=len(e.replace('\n',' '))/(b-a); wj=max(map(len,j.split('\n'))); we=max(map(len,e.split('\n')))
    if cj>6.05 or ce>18 or wj>24 or we>54 or a<p: print('要直し',a,round(cj,1),round(ce,1),wj,we)
    p=b
