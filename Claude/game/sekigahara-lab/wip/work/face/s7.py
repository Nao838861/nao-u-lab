from ed2 import F
import re
k=F()
k.R("base = [.245, .126, .070]","base = [.230, .130, .078]").R("max(0, k.eo - .09)","max(0, k.eo - .05)")
k.R("[mix(a * 1.30, .34, w), mix(a, .315, w), mix(a * .78, .28, w)]","[mix(a * 1.30, .25, w), mix(a, .232, w), mix(a * .78, .205, w)]")
k.R("st(0, h.ed ?? 16, d) ** .8","st(0, h.ed ?? 24, d)")
k.R("+ 46 * st(30, 62, X); return st(top + 5, top - 4, Y)","+ 38 * st(28, 64, X); return st(top + 7, top - 9, Y)")
def sub(id,*ab):
    i=k.t.index('\n  %s: {'%id)+1;j=k.t.index('\n',i);s=k.t[i:j]
    for a,b in ab: assert s.count(a)==1,(id,a); s=s.replace(a,b)
    k.t=k.t[:i]+s+k.t[j:]
sub('honda',("y: -1, g: .10","y: -1, g: .04"),("l: 13, g: .36","l: 13, g: .24"),("g: .5, s: .8","g: .30, s: .8"),("hr: { g: .46","hr: { g: .20"),("fg: .4","fg: .25"))
sub('sakon',("l: 14, g: .52","l: 14, g: .42"),("hr: { g: .52","hr: { g: .36"))
sub('ogawa',("l: 15, g: .82","l: 15, g: .62"),("hr: { g: .74","hr: { g: .52"))
sub('shimazu',("mu: { w: 30, h: 3.4","mu: { w: 27, h: 3.6"),("br: { up: 5,","br: { up: 6,"))
k.save()
