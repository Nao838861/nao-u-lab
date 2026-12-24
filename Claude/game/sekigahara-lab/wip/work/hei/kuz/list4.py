import json,os
json.dump(sorted(int(f[1:5]) for f in os.listdir('H4c') if f[0]=='f'),open('list4.json','w'))
