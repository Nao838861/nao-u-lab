s=open('site/style.css',encoding='utf8',newline='').read().replace('\r\n','\n')
i=s.index('#summary { position: fixed;'); j=s.index('#panel section.sm-flash'); 
new='''/* 合戦の結果。夕暮れの戦場の上に、和紙の一枚を置く */
#summary { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(660px, 94vw); box-sizing: border-box; max-height: 94vh; overflow-y: auto; z-index: 6; padding: 24px 40px 18px; text-align: center;
  background: radial-gradient(ellipse at 50% 20%, rgba(252,247,236,.97), rgba(240,230,209,.96)); color: #2b2118; box-shadow: 0 0 0 1px rgba(120,92,48,.5), 0 18px 60px rgba(20,8,0,.55); font-size: 15px; line-height: 1.6; --side: #6b5a40; }
#summary:not([hidden]) { animation: sm-in .9s ease-out; } @keyframes sm-in { from { opacity: 0; transform: translate(-50%, calc(-50% + 18px)); } }
#summary.win-E { --side: #a8321a; } #summary.win-W { --side: #24478a; }
#summary p { margin: 0; } #summary .sm-kicker { font-size: 13px; letter-spacing: .3em; color: #6d6150; }
#summary h2 { margin: 4px 0 2px; font: 400 clamp(38px, 5vw, 58px)/1.2 var(--brush); letter-spacing: .06em; color: var(--side); }
#summary .sm-when b { font-size: 17px; color: var(--side); }
#summary .sm-sides { display: grid; gap: 8px; margin: 16px 0 14px; padding: 14px 0; border: solid rgba(120,92,48,.35); border-width: 1px 0; }
#summary .sm-side { display: grid; grid-template-columns: 3em minmax(0, 1fr) 7.5em 8.5em; gap: 0 14px; align-items: center; text-align: right; font-variant-numeric: tabular-nums; }
#summary .sm-side b { text-align: left; font-size: 17px; } #summary .sm-side.W b { color: #24478a; } #summary .sm-side.E b { color: #a8321a; }
#summary .sm-side em { font-style: normal; font-weight: 700; font-size: 18px; }
#summary .sm-bar { display: flex; justify-content: flex-end; height: 14px; } #summary .W .sm-bar { background: #2f55b4; } #summary .E .sm-bar { background: #c4511c; }
#summary .sm-bar i { height: 100%; background: repeating-linear-gradient(45deg, #2a2018 0 3px, #6a5c4a 3px 6px); }
#summary .sm-after { font-family: "Yu Mincho", "Hiragino Mincho ProN", serif; font-weight: 600; font-size: 16px; }
#summary .sm-main { position: relative; display: grid; gap: 2px; justify-items: center; align-content: end; width: 100%; min-height: 158px; margin: 16px 0 12px; padding: 0 20px 14px; overflow: hidden; border: 1px solid #f0d59a; background: #842012; color: #fff8e8; box-shadow: 0 0 0 4px rgba(20,12,8,.12), 0 8px 24px rgba(60,20,0,.35); cursor: pointer; animation: go-glow 2.6s ease-in-out infinite; }
#summary .sm-main .sm-faces { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(9, 1fr); } #summary .sm-main img { width: 100%; height: 108px; object-fit: cover; object-position: 50% 18%; }
#summary .sm-main .sm-faces::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgba(132,32,18,0) 28%, rgba(132,32,18,.94) 64%, #842012 72%); }
#summary .sm-main b { position: relative; font: 700 32px/1.25 "Yu Mincho", "Hiragino Mincho ProN", serif; letter-spacing: .22em; text-indent: .22em; text-shadow: 0 2px 8px rgba(40,6,0,.7); } #summary .sm-main small { position: relative; font-size: 14px; }
#summary .sm-main:hover, #summary .sm-main:focus-visible { border-color: #fff0c8; outline: 3px solid #e9b04a; outline-offset: 2px; } #summary .sm-main:hover img { filter: brightness(1.12); }
#summary.read .sm-main { min-height: 84px; align-content: center; padding: 10px 20px; background: linear-gradient(#b8361f, #842012); }
#summary .sm-actions { display: flex; gap: 12px; justify-content: center; } #summary .sm-actions button { min-height: 40px; padding: 6px 20px; font-size: 15px; background: none; border: 1px solid #a8977a; color: #3a2d1e; cursor: pointer; } #summary .sm-actions button[hidden] { display: none; }
#summary .sm-actions button:hover { background: #fff8e8; border-color: #8a2a1a; }
#summary .caveat { margin-top: 10px; font-size: 12px; color: #6d6150; } #summary.soon .caveat span { display: none; } #summary.soon .caveat::after { content: 'まもなくタイトルへ戻ります'; font-size: 14px; color: #3a2d1e; }
@media (max-height: 700px) { #summary { padding: 12px 34px 10px; } #summary .sm-sides { margin: 8px 0; padding: 8px 0; } #summary .sm-main { min-height: 128px; margin: 10px 0 8px; } #summary .sm-main img { height: 84px; } #summary h2 { font-size: 40px; } }
@media (prefers-reduced-motion: reduce) { #summary, #summary .sm-main { animation: none !important; } }
@media (max-width: 700px) { #summary { padding: 14px 16px 12px; } #summary .sm-side { grid-template-columns: 3em 1fr 1fr; } #summary .sm-bar { grid-column: 1 / -1; grid-row: 2; } #summary .sm-main .sm-faces { grid-template-columns: repeat(5, 1fr); } #summary .sm-main img:nth-child(n + 6) { display: none; } }
.zk-home { position: absolute; right: 62px; top: 12px; padding: 8px 20px; border: 1px solid #f0d59a !important; background: linear-gradient(#b8361f, #842012) !important; color: #fff8e8; font-size: 16px; font-weight: 700; letter-spacing: .08em; cursor: pointer; } .zk-home[hidden] { display: none; }
'''
s=s[:i]+new+s[j:]
k=s.index('#panel section.sm-flash'); m=s.index('@media (max-width: 700px) { #summary .sm-people'); e=s.index('\n',m)+1
print(s[k:e][:400]); s=s[:k]+s[e:]
a=s.index('  #summary { width: min(410px'); b=s.index('  #summary .sm-actions button { font-size: 12px'); b=s.index('\n',b)+1; print(s[a:b]); s=s[:a]+"  #summary { max-height: 90dvh; }\n"+s[b:]
s=s.replace('#info h2, #summary h2 { font-size: 18px; }','#info h2 { font-size: 18px; }')
open('site/style.css','w',encoding='utf8',newline='').write(s.replace('\n','\r\n'))
m=open('site/max.css',encoding='utf8',newline='').read()
m+='''/* 結び：夕暮れの戦場に筆の字を置く。黒い帯や黒地は使わない */\r
.ending > *:not(#view):not(#ending):not(#summary):not(#fade):not(#zukan):not(script) { display: none !important; }\r
#ending { position: fixed; inset: 0; z-index: 4; } #ending[hidden] { display: none; } #ending p { position: absolute; margin: 0; opacity: 0; transition: opacity .9s, transform 4s ease-out; color: #fff6e2; font-family: var(--brush); text-shadow: 0 0 34px rgba(40,14,0,.75), 0 0 8px rgba(30,10,0,.7), 0 2px 4px rgba(20,6,0,.6); pointer-events: none; }\r
#enWord { right: 9vw; top: 50%; writing-mode: vertical-rl; font-size: min(6.4vh, 5vw); line-height: 1.1; letter-spacing: .1em; transform: translate(0, calc(-50% + 10px)); } #ending #enWord.on { opacity: 1; transform: translate(0, -50%); }\r
#enTitle { left: 0; right: 0; top: 34%; text-align: center; transform: scale(.985); } #enTitle b { display: block; font-weight: 400; font-size: min(15vw, 26vh); line-height: 1.05; letter-spacing: .05em; } #enTitle small { display: block; margin-top: .3em; font-size: min(3.2vw, 5vh); letter-spacing: .3em; text-indent: .3em; } #ending #enTitle.on { opacity: 1; transform: none; }\r
#enSkip { position: absolute; right: 26px; bottom: 24px; min-height: 40px; padding: 8px 18px; font-size: 15px; background: rgba(20,14,8,.5); color: #fff; border: 1px solid rgba(255,240,210,.5); cursor: pointer; } #enSkip:hover, #enSkip:focus-visible { background: rgba(120,40,24,.85); } #enSkip[hidden] { display: none; }\r
'''
open('site/max.css','w',encoding='utf8',newline='').write(m)
