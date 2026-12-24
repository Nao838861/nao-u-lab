import io,re,sys
T=[(0.4,3.6,"この列は、なぜ\n激しく往復するのか","Why do these rows\nrush back and forth?"),
(4.2,10.4,"ユーザーの指摘：横一列の人たちが\n激しく上下に出入りしている","The report: soldiers in a row\nkeep rushing in and out."),
(11.1,15.9,"全員の動いた跡を線にし、\n3回以上折り返した兵を赤にした","We drew every soldier's path. Red means\nthe soldier turned back 3 or more times."),
(16.1,20.3,"6秒で、約2万1千人中\n4,720人が往復していた","In 6 seconds, 4,720 of about\n21,000 soldiers did so."),
(20.6,26.7,"赤い兵のうち、控えの1組38人を追う。\n計算上の組の位置は、ほとんど動かない","Follow one waiting group of 38. In the\nsimulation, the group itself barely moves."),
(27.2,31.0,"動いていたのは、\nその組が立つ場所だった","What moved was the place\nwhere the group is told to stand."),
(31.2,35.2,"戦況の計算が進むたびに、\n立つ場所を決め直していた","It was chosen again at every\nstep of the battle simulation."),
(35.8,40.4,"直し：決めた場所を守り、\n移す時も毎秒2.2mまでにした","The fix: keep the chosen place,\nand move it at 2.2 m/s at most."),
(40.6,42.8,"場所は、ほぼ跳ばなくなった","The place hardly jumps now."),
(43.4,47.6,"同じ時刻、同じカメラで、\nもう一度数える","Same time, same camera.\nCount again."),
(49.8,52.8,"往復は、\n4,720人から171人に減った","From 4,720 soldiers\ndown to 171."),
(53.3,58.3,"数え方と、直しの仕様。\n171人は、まだ残っている","How we counted, and the full fix.\n171 soldiers still do it.")]
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t%3600//60,t%60,round(t%1*1000)); p=0
for k,n in((2,'ja'),(3,'en')): io.open(f'out/ofuku_v1_{n}.srt','w',encoding='utf-8',newline='\n').write('\n'.join(f'{i+1}\n{f(q[0])} --> {f(q[1])}\n{q[k]}\n' for i,q in enumerate(T)))
for a,b,j,e in T:
    cj=len(re.sub('[、。\n]','',j))/(b-a); ce=len(e.replace('\n',' '))/(b-a); wj=max(map(len,j.split('\n'))); we=max(map(len,e.split('\n')))
    if cj>6.05 or ce>17 or wj>24 or we>42 or a<p: print('要直し',a,round(cj,1),round(ce,1),wj,we)
    p=b
