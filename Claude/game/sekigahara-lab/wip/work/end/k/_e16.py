import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/battle.js',[("function hidePop() { pop.hidden = true; st.cur = null; grid.querySelector(`[data-id=\"${CSS.escape(st.lastId ?? '')}\"]`)?.focus(); }","function hidePop() { pop.hidden = true; st.cur = null; (grid.querySelector(`[data-id=\"${CSS.escape(st.lastId ?? '')}\"]`) ?? root).focus(); } // 焦点を図鑑の中に残し、続けて Esc で閉じられるようにする"),
("    if (id) show(ZK_PEOPLE[id]?.[0].id ?? id);","    if (id) show(st.lastId = ZK_PEOPLE[id]?.[0].id ?? id);")])
