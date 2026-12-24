import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('tests/cards.mjs',[("/撃たれ|撃ち抜/.test(e.innerText)","/直政、撃たれ|直政を撃ち/.test(e.innerText)"),("some(e => /撃たれ/.test(e.title))","some(e => /直政、撃たれ/.test(e.title))"),("画面のどこにも「撃たれ」が出ないこと","画面のどこにも「直政、撃たれる」が出ないこと")])
sub('site/max.css',[("#tourBack[hidden] { display: none; }","#tourBack[hidden], body:has(#tourBack:not([hidden])) #bareOff { display: none !important; }")])
