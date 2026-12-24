import urllib.request,urllib.parse,json
for q in ["真禅院","朝倉山真禅院","南宮山","毛利秀元陣所古跡","吉川広家陣所"]:
    u='https://msearch.gsi.go.jp/address-search/AddressSearch?'+urllib.parse.urlencode(dict(q=q))
    try:
        for r in json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'map-check/1.0'}),timeout=15))[:6]: print(q,r['geometry']['coordinates'],r['properties'].get('title'))
    except Exception as e: print(q,e)
ov='[out:json][timeout:20];nwr(35.335,136.495,35.375,136.545)[~"^(historic|tourism|natural|amenity)$"~"."]["name"];out center tags;'
try:
    d=json.load(urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter',data=urllib.parse.urlencode({'data':ov}).encode(),headers={'User-Agent':'map-check/1.0'}),timeout=30))
    for e in d['elements']:
        c=e.get('center',e); print(round(c['lat'],5),round(c['lon'],5),e['tags']['name'],e['tags'].get('ele',''))
except Exception as e: print(e)
from lib import *
for j in range(3,nz-3):
    for i in range(3,nx-3):
        if H[j,i]>380 and H[j,i]==H[j-3:j+4,i-3:i+4].max(): print('peak',x0+i*st,z0+j*st,H[j,i], 'lon',round(136.5+(x0+i*st-1139.7)/90780,5),'lat',round(35.36-(z0+j*st-3.9)/110940,5))
