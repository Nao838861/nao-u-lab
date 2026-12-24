import json,statistics as s,sys
O=json.load(open('fit/fit.json'));K=list(O['ishida']['F']);C={}
print('id'.ljust(10),*[k.rjust(6) for k in K])
for i,v in O.items(): print(i.ljust(10),*[f"{v['F'][k]:6.2f}" for n,k in enumerate(K)])
for n,k in enumerate(K): C[k]=s.median(v['F'][k] for v in O.values())
print('median'.ljust(10),*[f"{C[k]:6.2f}" for k in K])
if len(sys.argv)>1: json.dump({k:round(v,3 if k in('mw','es') else 1) for k,v in C.items() if abs(v)>(.03 if k in('mw','es') else .25)},open('fit/com.json','w'))
