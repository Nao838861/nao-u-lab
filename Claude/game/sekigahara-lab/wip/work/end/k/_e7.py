import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/max.css',[("/* 結び：夕暮れの戦場に","""/* 右上の「この戦いを近くで見る」の列と、左の履歴の間に説明を収める（幅の狭い画面で重なっていた） */
@media (min-width: 1101px) and (max-width: 1516px) { #card:not(.cine):not(.wide) { left: calc(50% - 116px); width: min(520px, calc(100vw - 784px)); min-width: 310px; } }
@media (min-width: 901px) and (max-width: 1100px) { body:not(.closetalk):not(.cutin) #card:not(.cine):not(.wide) { top: 110px; } }
/* 結び：夕暮れの戦場に""")])
sub('site/js/epilogue.js',[]) if 0 else None
