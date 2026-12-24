# 動画① AI がどう作ったか。C（動画の場所と時刻）は、章がそろってから足す
PARTS=[(('最初の版から、今まで','From the first version to now'),[('全体の変化','Overview')]),
 (('兵を作る','Making the soldiers'),[('足軽','Foot soldier'),('馬の体','Horse body'),('馬の動き','Horse motion'),('LOD','LOD'),('歩き','Walk')]),
 (('武将に寄る','Up close: the generals'),[('顔','Face'),('鎧','Armor'),('手','Hands')]),
 (('景色','The land'),[('木','Trees')]),(('音を作る','Making the sound'),[('音','Sound')])]
Q={'音':('音声ファイルなしで、戦場の音をどう作ったのか','How do you make a battlefield with no audio files?'),'馬の動き':('馬の走りを、どうやって式で作ったのか','How does a horse gallop from equations?'),'馬の体':('馬の体を、どうやって式で作ったのか','How is a horse built from equations?'),'全体の変化':('最初の版から、どう変わったのか','How did it change?'),'足軽':('AIは、足軽をどうやって作ったのか','How does an AI model a soldier?'),'LOD':('何を捨てて、何を残したのか','What was removed, and what was kept?'),'歩き':('歩く動きを、なぜ何度も作り直したのか','Why was the walk remade again and again?'),
 '顔':('似ていない顔を、どうやって似せたのか','How did the face come to match the portrait?'),'鎧':('なぜ、本物に見えなかったのか','Why did the armor look fake?'),'手':('壊れていた手を、どう直したのか','How were the broken hands fixed?'),'木':('この木は、どうやって作ったのか','How is this tree made?')}
C=[]
