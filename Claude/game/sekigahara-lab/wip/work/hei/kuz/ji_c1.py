OLD='sub.py'
REP={27.2:("この場面では、約900人。\n打つ、受けるを、毎フレーム選ぶ","About 900 men in this shot. Each one picks\na target, strikes and blocks on his own.")}
INS=dict(
tai=[(.4,4.6,"隊が持つのは、数字だけ。\n兵の姿は、まだどこにもない","A unit is only numbers.\nThere are no soldiers in it yet."),
(4.9,10.6,"人数が減ると、円も縮む。面積が\n人数に比例するよう、平方根で決める","Fewer men, smaller circle. The square root\nkeeps the area in step with the headcount.")],
kumi=[(.4,5.2,"隊を割った組も、同じ28個。\n疲れや列の向きは、組ごとに違う","Each group also stores 28 numbers, with its\nown fatigue and its own facing."),
(5.5,12,"戦って疲れた組は下がり、\n後ろの組が代わりに出る","A tired group falls back,\nand the one behind takes its place.")],
kidou=[(.4,4.8,"兵が追うのは、組の今ではなく、\n少し前の組","A soldier follows where\nhis group was a moment ago."),
(5.1,9,"そのために、位置と向きを\n1枚のテクスチャへ残す","So positions and facing are\nkept in one texture."),
(9.3,13.6,"新しい行で、一番古い行を\n上書きする","Each new row\noverwrites the oldest.")],
gpu=[(.4,5,"17万人の位置は GPU で決める。\n前フレームを読み、次を書く","The GPU places all 170,000 men. It reads\nthe last frame and writes the next."),
(5.3,9.4,"読む側と書く側の2組を、\n毎フレーム入れ替える","Two sets, one to read and one to write.\nThey swap every frame."),
(9.7,13.6,"遅れは兵ごとに違うので、\n列が一斉には動かない","Every man has a different delay,\nso a line never moves as one block.")],
hyou=[(.5,5,"大きな判断は、少なく遅く。\n体の動きは、多く速く","Big decisions: few and slow.\nBody motion: many and fast."),
(5.3,9.6,"2秒に1回の計算を、\n毎フレームの動きへつないでいる","A step every 2 seconds\nbecomes motion in every frame.")])
