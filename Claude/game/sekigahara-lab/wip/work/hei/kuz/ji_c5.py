OLD='sub5.py'
DROP=[.4,14.4,116.8]
REP={50.0:("「550m以内にいる」検査を足すと、\nこの版は落ちた","We added a check: stay within 550 m.\nThis version failed it."),107.9:("この動画を作る間にも、2項目が落ちた。\n直すべきだったのは、検査の方","Two failed while we made this film.\nThis time, the check itself was wrong.")}
INS=dict(
atama=[(.3,4.3,"17万人の合戦が、おかしくないと\nどうやって確かめるのか","How do you make sure a battle\nof 170,000 men is not wrong?")],
dou=[(.4,4.6,"検査では、画を出さない。\n計算だけなら、3分で1日が終わる","The checks draw nothing.\nThe whole day takes three minutes."),
(5,8.8,"出来事の時刻を記録して、\n条件に合うかを式で比べる","Events are logged with their times,\nthen compared with a condition."),
(9.2,12.6,"乱数が無いので、\n同じ版なら必ず同じ結果になる","No random numbers, so the same\nversion always gives the same result.")],
ichiran=[(.4,5.4,"いちばん多いのは、\n誰が先で、誰が後か","Most of them ask\nwho comes first."),
(5.8,11,"人数や距離だけでなく、\n字幕や台詞の出る順番も見る","They also cover headcounts, distances\nand the order of captions and lines.")],
maku=[(.4,4.4,"上から見た陣幕と、兵の足あと。\n黄色が、幕を抜けた所","Curtains and tracks from above.\nYellow marks a crossing."),
(5,11.6,"17万人が毎フレーム読むので、\n1回読むだけで分かる形にした","All 170,000 men read it every frame,\nso one lookup has to be enough.")],
gaku=[(.4,3.6,"人の感想は、そのままでは\nプログラムに渡せない","A feeling cannot be\nhanded to a program."),
(4,7.2,"この兵を、\n1人だけ追いかける","Let us follow\nthis one man."),
(7.8,12.6,"前の版は、傾きが細かく震えている。\n曲がり方の急さを、数にした","Before, the lean trembles.\nWe turned that into one number."),
(13,18.6,"直した版は、なめらかな線になる。\n数も、20分の1以下に減った","After the fix the line is smooth,\nand the number is over 20 times smaller."),
(19.4,22.8,"原因は、組の足あとの読み方。\n0.1秒ごとに、段差ができていた","The cause: how past positions were read.\nThere was a step every 0.1 s."),
(23.2,26.7,"間をつないで読むと、\n段差が消えた","Blending between two samples\nremoved the steps.")],
yoko=[(.4,5.6,"朝の石田隊の前。\n早送りにすると、列が落ち着かない","In front of Ishida's army in the morning.\nIn fast motion, the rows never settle."),
(6.3,10.4,"どの兵がおかしいかを、\n目で探さず、全員分を数える","We do not search by eye.\nWe count every man."),
(10.8,16.2,"赤が、3回以上向き直った兵。\n待っている組に、固まっていた","Red men turned three times or more.\nAlmost all were in waiting groups."),
(16.9,20.6,"待つ場所が、2秒ごとに\n遠くへ選び直されていた","Their waiting place was re-chosen\nfar away at every step."),
(21,24.2,"動かす速さに上限を付けると、\n列が落ち着いた","A limit on how fast it can move\ncalmed the rows.")],
hyou=[(.5,4.8,"検査は、見つけた失敗の数だけ増える。\n最初は13項目だった","Every failure we find adds a check.\nWe started with 13."),
(5.1,9.6,"見て気づくのは人、\n数えて直すのは計算","People notice.\nThe computer counts and verifies.")])
