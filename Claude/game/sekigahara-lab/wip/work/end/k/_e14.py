import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/epilogue.js',[("P.view.haze = 2.6 - .9 * b; P.view.warm = 3 - 1.7 * b; P.view.duskEl = .09 + .035 * b;","P.view.haze = 2.6 - 1.1 * b; P.view.warm = 3 - 1.9 * b; P.view.duskEl = .10 + .03 * b;"),
 ("P.view.warm = 3; P.view.low = [.006, 14, .00003];\n      return (t) => { const b","P.view.warm = 3; P.view.low = [.006, 14, .00003]; P.view.cloud = .31;\n      return (t) => { const b"),
 ("P.view.duskEl = .09; };","P.view.duskEl = .09; P.view.cloud = 0; };")])
M='radial-gradient(ellipse 47% 58% at 50% 46%, #000 52%, transparent 100%)'
sub('site/style.css',[(f"-webkit-mask: {M}; mask: {M};",f"-webkit-mask: radial-gradient(ellipse 48% 60% at 50% 50%, #000 50%, transparent 98%), linear-gradient(transparent 1%, #000 20%); -webkit-mask-composite: source-in; mask: radial-gradient(ellipse 48% 60% at 50% 50%, #000 50%, transparent 98%), linear-gradient(transparent 1%, #000 20%); mask-composite: intersect;"),
 ("rgba(24,12,4,.62), rgba(24,12,4,.34) 55%, rgba(24,12,4,0) 100%)","rgba(24,12,4,.44), rgba(24,12,4,.26) 55%, rgba(24,12,4,0) 100%)"),
 ("color: #fff8e6; font-size: 15px; line-height: 1.6;","color: #fff8e6; font-size: clamp(15px, 1.65vh, 24px); line-height: 1.6;"),
 ("#summary .sm-when { font-size: 17px; }","#summary .sm-when { font-size: 1.12em; }"),("#summary .sm-side b { font-size: 16px; }","#summary .sm-side b { font-size: 1.08em; }"),
 ("#summary .caveat { font-size: 12.5px; opacity: .92; }","#summary .caveat { font-size: .84em; opacity: .94; }"),
 ("position: relative; font-size: 18px; letter-spacing: .08em; }","position: relative; font-size: 1.2em; letter-spacing: .08em; }"),
 ("padding: 0 2vw; font-size: 13px; line-height: 1.4; min-height: 2.8em; }","padding: 0 1.9vw; font-size: .87em; line-height: 1.4; min-height: 2.8em; text-wrap: balance; }"),
 ("#summary .sm-choices small { font-size: 14px; }","#summary .sm-choices small { font-size: .95em; }")])
