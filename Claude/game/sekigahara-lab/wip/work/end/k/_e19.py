import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/main.js',[("<b>もしも</b><small>小早川が動かなかったら</small>","<b>もしも</b><small>${['west', 'neutral'].includes(play.opts.kobaya) ? '小早川が寝返っていたら' : '小早川が動かなかったら'}</small>")])
s=open('site/style.css',encoding='utf8',newline='').read(); a="#summary .sm-links { gap: 0;"; assert s.count(a)==1
s=s.replace(a,"#summary .caveat { text-wrap: balance; } "+a); open('site/style.css','w',encoding='utf8',newline='').write(s)
